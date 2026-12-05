import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { N8N_CLIENT } from '../src/automation/n8n-webhook.client';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_DEV_PASSWORD = 'TestOnlyLocalPassword!2026';
const WEBHOOK_SECRET = 'e2e-integration-webhook-secret';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

const BRIEF_TEXT = [
  'Harbor Launch Campaign Brief',
  '- Must deliver a 60-second hero spot for the marina launch',
  '- Produce two social cutdowns for paid channels',
  '- Risk: tight post-production timeline before the seasonal window',
].join('\n');

type Row = Record<string, unknown>;

interface FakeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

interface FakeStore {
  jobs: Row[];
  suggestions: Row[];
  projects: Row[];
  milestones: Row[];
  tasks: Row[];
  activities: Row[];
  users: FakeUser[];
}

interface QueryArgs {
  where?: Row;
  data?: Row;
  include?: Row;
  select?: Row;
  orderBy?: Row | Row[];
  take?: number;
  by?: string[];
}

/**
 * Minimal, generic predicate evaluator that understands the subset of Prisma
 * `where` operators exercised by the production flow (equality, null checks,
 * `in`/`not`, numeric/date ranges and nested `is`).
 */
function valueMatches(value: unknown, condition: unknown): boolean {
  if (condition === null) {
    return value === null || value === undefined;
  }
  if (condition instanceof Date) {
    return value instanceof Date && value.getTime() === condition.getTime();
  }
  if (typeof condition === 'object' && !Array.isArray(condition)) {
    const cond = condition as Row;
    if ('equals' in cond) return valueMatches(value, cond.equals);
    if ('in' in cond) return Array.isArray(cond.in) && cond.in.some((item) => valueMatches(value, item));
    if ('notIn' in cond) return Array.isArray(cond.notIn) && !cond.notIn.some((item) => valueMatches(value, item));
    if ('not' in cond) return !valueMatches(value, cond.not);
    if ('lt' in cond) return value != null && compareValues(value, cond.lt) < 0;
    if ('lte' in cond) return value != null && compareValues(value, cond.lte) <= 0;
    if ('gt' in cond) return value != null && compareValues(value, cond.gt) > 0;
    if ('gte' in cond) return value != null && compareValues(value, cond.gte) >= 0;
    if ('is' in cond) return valueMatches(value ?? {}, cond.is);
    return true;
  }
  return value === condition;
}

function matchesWhere(record: Row, where?: Row): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') {
      return Array.isArray(condition) && condition.some((clause) => matchesWhere(record, clause as Row));
    }
    if (key === 'AND') {
      return Array.isArray(condition) && condition.every((clause) => matchesWhere(record, clause as Row));
    }
    return valueMatches(record[key], condition);
  });
}

function compareValues(a: unknown, b: unknown): number {
  const toTime = (value: unknown): number =>
    value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
  return toTime(a) - toTime(b);
}

function compareNullable(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (a instanceof Date || b instanceof Date) return compareValues(a, b);
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

function sortRows(items: Row[], orderBy?: Row | Row[]): Row[] {
  if (!orderBy) return items;
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...items].sort((a, b) => {
    for (const clause of clauses) {
      const entry = Object.entries(clause)[0];
      if (!entry) continue;
      const [field, direction] = entry;
      const result = compareNullable(a[field], b[field]);
      if (result !== 0) return direction === 'desc' ? -result : result;
    }
    return 0;
  });
}

/** Returns the first record, failing loudly when the store is unexpectedly empty. */
function first<T>(items: T[]): T {
  const [item] = items;
  if (item === undefined) {
    throw new Error('Expected at least one record in the fake store.');
  }
  return item;
}

/**
 * Stateful in-memory Prisma stand-in that supports the exact queries the
 * end-to-end flow performs, so a single HTTP-driven test can exercise the whole
 * brief → suggestion → approval → dashboard pipeline.
 */
function createFakePrisma() {
  const store: FakeStore = {
    jobs: [],
    suggestions: [],
    projects: [],
    milestones: [],
    tasks: [],
    activities: [],
    users: [
      { id: '11111111-1111-4111-8111-111111111101', name: 'Alex Mercer', email: 'admin@houseboat.example', role: 'ADMIN', isActive: true },
      { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example', role: 'MANAGER', isActive: true },
      { id: MEMBER_ID, name: 'Samira Patel', email: 'member@houseboat.example', role: 'TEAM_MEMBER', isActive: true },
    ],
  };

  const userSummary = (id: unknown): Row | null => {
    const user = store.users.find((candidate) => candidate.id === id);
    return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
  };

  const withJobIncludes = (job: Row, include?: Row): Row =>
    include ? { ...job, submittedBy: userSummary(job.submittedById) } : { ...job };

  const withSuggestionIncludes = (suggestion: Row, include?: Row): Row => {
    const result: Row = { ...suggestion };
    if (!include) return result;
    if (include.aiJob) {
      const job = store.jobs.find((candidate) => candidate.id === suggestion.aiJobId);
      result.aiJob = job ? { ...job, submittedBy: userSummary(job.submittedById) } : null;
    }
    if (include.reviewedBy) {
      result.reviewedBy = suggestion.reviewedById ? userSummary(suggestion.reviewedById) : null;
    }
    if (include.approvedProject) {
      const project = store.projects.find((candidate) => candidate.id === suggestion.approvedProjectId);
      result.approvedProject = project
        ? { id: project.id, code: project.code, title: project.title, status: project.status }
        : null;
    }
    return result;
  };

  const withProjectIncludes = (project: Row, _include?: Row): Row => {
    const milestones = store.milestones
      .filter((milestone) => milestone.projectId === project.id)
      .map((milestone) => ({ id: milestone.id, status: milestone.status }));
    const tasksCount = store.tasks.filter((task) => task.projectId === project.id && !task.archivedAt).length;
    return {
      ...project,
      owner: userSummary(project.ownerId),
      milestones,
      _count: { tasks: tasksCount, milestones: milestones.length, documents: 0 },
    };
  };

  const withTaskIncludes = (task: Row, include?: Row): Row => {
    if (!include) return { ...task };
    const project = store.projects.find((candidate) => candidate.id === task.projectId);
    return {
      ...task,
      project: project ? { id: project.id, code: project.code, title: project.title, status: project.status } : null,
      assignee: task.assigneeId ? userSummary(task.assigneeId) : null,
      createdBy: task.createdById ? userSummary(task.createdById) : null,
    };
  };

  const prisma = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    user: {
      findUnique: ({ where }: QueryArgs) =>
        Promise.resolve(store.users.find((user) => user.id === where?.id) ?? null),
      findMany: () => Promise.resolve(store.users),
    },
    aIJob: {
      create: ({ data, include }: QueryArgs) => {
        const job: Row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          extractedData: null,
          errorMessage: null,
          correlationId: null,
          ...(data ?? {}),
        };
        store.jobs.push(job);
        return Promise.resolve(withJobIncludes(job, include));
      },
      findUnique: ({ where, include }: QueryArgs) => {
        const job = where?.id
          ? store.jobs.find((candidate) => candidate.id === where.id)
          : store.jobs.find((candidate) => candidate.idempotencyKey === where?.idempotencyKey);
        return Promise.resolve(job ? withJobIncludes(job, include) : null);
      },
      findMany: () => Promise.resolve(store.jobs),
      update: ({ where, data, include }: QueryArgs) => {
        const job = store.jobs.find((candidate) => candidate.id === where?.id);
        if (!job) throw new Error('AI job not found in fake store.');
        Object.assign(job, data, { updatedAt: new Date() });
        return Promise.resolve(withJobIncludes(job, include));
      },
    },
    aISuggestion: {
      create: ({ data }: QueryArgs) => {
        const suggestion: Row = {
          id: randomUUID(),
          createdAt: new Date(),
          reviewedById: null,
          reviewedAt: null,
          reviewNotes: null,
          approvedProjectId: null,
          ...(data ?? {}),
        };
        store.suggestions.push(suggestion);
        return Promise.resolve({ ...suggestion });
      },
      findFirst: ({ where }: QueryArgs) =>
        Promise.resolve(store.suggestions.find((suggestion) => matchesWhere(suggestion, where)) ?? null),
      findUnique: ({ where, include }: QueryArgs) => {
        const suggestion = store.suggestions.find((candidate) => candidate.id === where?.id);
        return Promise.resolve(suggestion ? withSuggestionIncludes(suggestion, include) : null);
      },
      findMany: ({ where, orderBy, take, include }: QueryArgs) => {
        let items = store.suggestions.filter((suggestion) => matchesWhere(suggestion, where));
        items = sortRows(items, orderBy);
        if (take) items = items.slice(0, take);
        return Promise.resolve(items.map((suggestion) => withSuggestionIncludes(suggestion, include)));
      },
      count: ({ where }: QueryArgs = {}) =>
        Promise.resolve(store.suggestions.filter((suggestion) => matchesWhere(suggestion, where)).length),
      updateMany: ({ where, data }: QueryArgs) => {
        const targets = store.suggestions.filter((suggestion) => matchesWhere(suggestion, where));
        targets.forEach((target) => Object.assign(target, data));
        return Promise.resolve({ count: targets.length });
      },
      update: ({ where, data }: QueryArgs) => {
        const suggestion = store.suggestions.find((candidate) => candidate.id === where?.id);
        if (!suggestion) throw new Error('Suggestion not found in fake store.');
        Object.assign(suggestion, data);
        return Promise.resolve({ ...suggestion });
      },
    },
    project: {
      create: ({ data, include }: QueryArgs) => {
        const project: Row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          archivedAt: null,
          ...(data ?? {}),
        };
        store.projects.push(project);
        return Promise.resolve(withProjectIncludes(project, include));
      },
      findUnique: ({ where }: QueryArgs) => {
        const project = where?.id
          ? store.projects.find((candidate) => candidate.id === where.id)
          : store.projects.find((candidate) => candidate.code === where?.code);
        return Promise.resolve(project ? withProjectIncludes(project) : null);
      },
      count: ({ where }: QueryArgs = {}) =>
        Promise.resolve(store.projects.filter((project) => matchesWhere(project, where)).length),
      groupBy: ({ by, where }: QueryArgs) => {
        const groups = new Map<string, number>();
        store.projects
          .filter((project) => matchesWhere(project, where))
          .forEach((project) => {
            const key = String(project[by?.[0] ?? 'status']);
            groups.set(key, (groups.get(key) ?? 0) + 1);
          });
        return Promise.resolve(
          [...groups.entries()].map(([status, count]) => ({ status, _count: { _all: count } })),
        );
      },
      findMany: ({ where, orderBy, take, include }: QueryArgs = {}) => {
        let items = store.projects.filter((project) => matchesWhere(project, where));
        items = sortRows(items, orderBy);
        if (take) items = items.slice(0, take);
        return Promise.resolve(items.map((project) => withProjectIncludes(project, include)));
      },
      delete: ({ where }: QueryArgs) => {
        const index = store.projects.findIndex((project) => project.id === where?.id);
        if (index >= 0) store.projects.splice(index, 1);
        return Promise.resolve({});
      },
    },
    milestone: {
      create: ({ data }: QueryArgs) => {
        const milestone: Row = { id: randomUUID(), createdAt: new Date(), ...(data ?? {}) };
        store.milestones.push(milestone);
        return Promise.resolve({ ...milestone });
      },
      count: ({ where }: QueryArgs = {}) =>
        Promise.resolve(store.milestones.filter((milestone) => matchesWhere(milestone, where)).length),
    },
    task: {
      create: ({ data, include }: QueryArgs) => {
        const task: Row = {
          id: randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          archivedAt: null,
          ...(data ?? {}),
        };
        store.tasks.push(task);
        return Promise.resolve(withTaskIncludes(task, include));
      },
      count: ({ where }: QueryArgs = {}) =>
        Promise.resolve(store.tasks.filter((task) => matchesWhere(task, where)).length),
      findMany: ({ where, orderBy, take, include }: QueryArgs = {}) => {
        let items = store.tasks.filter((task) => matchesWhere(task, where));
        items = sortRows(items, orderBy);
        if (take) items = items.slice(0, take);
        return Promise.resolve(items.map((task) => withTaskIncludes(task, include)));
      },
    },
    activityLog: {
      create: ({ data }: QueryArgs) => {
        const activity: Row = { id: randomUUID(), createdAt: new Date(), ...(data ?? {}) };
        store.activities.push(activity);
        return Promise.resolve({ ...activity });
      },
      findMany: ({ where, orderBy, take, include }: QueryArgs = {}) => {
        let items = store.activities.filter((activity) => matchesWhere(activity, where));
        items = sortRows(items, orderBy);
        if (take) items = items.slice(0, take);
        return Promise.resolve(
          items.map((activity) => (include?.actor ? { ...activity, actor: userSummary(activity.actorId) } : { ...activity })),
        );
      },
    },
  };

  return { prisma, store };
}

describe('End-to-End Integration (e2e)', () => {
  let app: INestApplication<App>;
  let fake: ReturnType<typeof createFakePrisma>;
  let n8nDispatchResult: { dispatched: boolean; attempts: number; statusCode?: number; errorMessage?: string };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_DEV_SEED = 'true';
    process.env.DEV_SEED_PASSWORD = TEST_DEV_PASSWORD;
    process.env.JWT_ACCESS_SECRET = 'e2e-test-jwt-secret-with-safe-length-1234';
    process.env.N8N_WEBHOOK_SECRET = WEBHOOK_SECRET;
    process.env.N8N_DISPATCH_ENABLED = 'false';

    fake = createFakePrisma();

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fake.prisma)
      .overrideProvider(N8N_CLIENT)
      .useValue({
        dispatchBriefJob: jest.fn().mockImplementation(() => Promise.resolve(n8nDispatchResult)),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginAs(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .send({ email, password: TEST_DEV_PASSWORD })
      .expect(200);
    return agent;
  }

  it('runs the complete happy path end-to-end and keeps every record traceable', async () => {
    n8nDispatchResult = { dispatched: false, attempts: 0 };
    const manager = await loginAs('producer@houseboat.example');

    // 1. Submit a synthetic brief (correlation id travels with the request).
    const submitRes = await manager
      .post('/api/v1/automation/brief-jobs')
      .set('x-request-id', 'hb-int-0001')
      .send({ sourceName: 'harbor-launch-brief.txt', briefText: BRIEF_TEXT, idempotencyKey: 'int-key-happy' })
      .expect(201);

    expect(submitRes.headers['x-request-id']).toBe('hb-int-0001');
    expect(submitRes.body.duplicate).toBe(false);
    expect(submitRes.body.job.status).toBe('COMPLETED');
    expect(submitRes.body.job.correlationId).toBe('hb-int-0001');
    const jobId = submitRes.body.job.id as string;

    // Local processing must have produced exactly one pending suggestion.
    expect(fake.store.suggestions).toHaveLength(1);
    expect(first(fake.store.suggestions).aiJobId).toBe(jobId);
    expect(first(fake.store.suggestions).reviewStatus).toBe('PENDING');

    // 2. A duplicate submission is deduplicated and never re-dispatched.
    const dupRes = await manager
      .post('/api/v1/automation/brief-jobs')
      .set('x-request-id', 'hb-int-0002')
      .send({ sourceName: 'harbor-launch-brief.txt', briefText: BRIEF_TEXT, idempotencyKey: 'int-key-happy' })
      .expect(201);
    expect(dupRes.body.duplicate).toBe(true);
    expect(dupRes.body.job.id).toBe(jobId);
    expect(fake.store.jobs).toHaveLength(1);
    expect(fake.store.suggestions).toHaveLength(1);

    // 3. The manager can see the pending suggestion.
    const listRes = await manager.get('/api/v1/suggestions?status=PENDING').expect(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].id).toBe(first(fake.store.suggestions).id);
    const suggestionId = listRes.body.items[0].id as string;

    // 4. Explicit approval creates the project, milestones and tasks.
    const approveRes = await manager
      .post(`/api/v1/suggestions/${suggestionId}/approve`)
      .set('x-request-id', 'hb-int-0003')
      .send({ projectTitle: 'Harbor Launch Campaign (approved)', priority: 'HIGH' })
      .expect(200);

    expect(approveRes.body.created).toEqual({ milestones: 3, tasks: 2 });
    expect(fake.store.projects).toHaveLength(1);
    expect(first(fake.store.projects).title).toBe('Harbor Launch Campaign (approved)');
    expect(fake.store.milestones).toHaveLength(3);
    expect(fake.store.tasks).toHaveLength(2);
    expect(first(fake.store.suggestions).reviewStatus).toBe('APPROVED');
    expect(first(fake.store.suggestions).approvedProjectId).toBe(first(fake.store.projects).id);

    // Approval activity is stamped with the request correlation id.
    const approvalActivity = fake.store.activities.find((activity) => activity.action === 'AI_SUGGESTION_APPROVED');
    expect(approvalActivity).toBeDefined();
    expect((approvalActivity?.metadata as Row).correlationId).toBe('hb-int-0003');

    // 5. Duplicate approval is refused and never creates a second project.
    await manager
      .post(`/api/v1/suggestions/${suggestionId}/approve`)
      .send({})
      .expect(409);
    expect(fake.store.projects).toHaveLength(1);
    expect(fake.store.milestones).toHaveLength(3);

    // 6. The dashboard reflects the newly created production work.
    const dashboardRes = await manager.get('/api/v1/dashboard').expect(200);
    expect(dashboardRes.body.metrics.activeProjectsCount).toBe(1);
    expect(dashboardRes.body.metrics.openTasksCount).toBe(2);
    expect(dashboardRes.body.metrics.pendingSuggestionsCount).toBe(0);
  });

  it('verifies the workflow callback boundary (secret, validation, idempotency)', async () => {
    n8nDispatchResult = { dispatched: true, attempts: 1, statusCode: 200 };
    const manager = await loginAs('producer@houseboat.example');

    const submitRes = await manager
      .post('/api/v1/automation/brief-jobs')
      .send({ sourceName: 'callback-brief.txt', briefText: BRIEF_TEXT, idempotencyKey: 'int-key-callback' })
      .expect(201);
    expect(submitRes.body.job.status).toBe('PROCESSING');
    const callbackJobId = submitRes.body.job.id as string;

    const extractedData = {
      projectTitle: 'Winter Harbor Teaser',
      summary: 'A short teaser produced from the synthetic workflow callback.',
      clientRequirements: ['Deliver before the winter window'],
      objectives: ['Build anticipation'],
      deliverables: ['30s teaser'],
      proposedMilestones: [{ title: 'Edit lock' }],
      draftTasks: [{ title: 'Assemble teaser cut', priority: 'HIGH' }],
      assumptions: ['Synthetic data only'],
      risks: ['Weather delays'],
      priority: 'MEDIUM',
    };

    // Missing secret is rejected.
    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .send({ jobId: callbackJobId, status: 'COMPLETED', extractedData })
      .expect(401);

    // Wrong secret is rejected.
    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .set('x-houseboat-webhook-secret', 'not-the-secret')
      .send({ jobId: callbackJobId, status: 'COMPLETED', extractedData })
      .expect(401);

    // Correct secret persists a validated suggestion exactly once.
    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .set('x-houseboat-webhook-secret', WEBHOOK_SECRET)
      .send({ jobId: callbackJobId, status: 'COMPLETED', extractedData })
      .expect(200);

    const forJob = fake.store.suggestions.filter((suggestion) => suggestion.aiJobId === callbackJobId);
    expect(forJob).toHaveLength(1);

    // Replaying the callback does not create a second suggestion.
    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .set('x-houseboat-webhook-secret', WEBHOOK_SECRET)
      .send({ jobId: callbackJobId, status: 'COMPLETED', extractedData })
      .expect(200);
    expect(fake.store.suggestions.filter((suggestion) => suggestion.aiJobId === callbackJobId)).toHaveLength(1);
  });

  it('discards malformed callback extractions without creating records', async () => {
    n8nDispatchResult = { dispatched: true, attempts: 1, statusCode: 200 };
    const manager = await loginAs('producer@houseboat.example');

    const submitRes = await manager
      .post('/api/v1/automation/brief-jobs')
      .send({ sourceName: 'malformed-callback.txt', briefText: BRIEF_TEXT, idempotencyKey: 'int-key-malformed' })
      .expect(201);
    const malformedJobId = submitRes.body.job.id as string;

    await request(app.getHttpServer())
      .post('/api/v1/automation/callbacks/brief-job')
      .set('x-houseboat-webhook-secret', WEBHOOK_SECRET)
      .send({ jobId: malformedJobId, status: 'COMPLETED', extractedData: { title: 'x' } })
      .expect(200);

    expect(fake.store.suggestions.filter((suggestion) => suggestion.aiJobId === malformedJobId)).toHaveLength(0);
  });

  it('blocks unauthorized review actions and validates approval input', async () => {
    await request(app.getHttpServer()).get('/api/v1/suggestions').expect(401);

    const member = await loginAs('member@houseboat.example');
    await member.get('/api/v1/suggestions').expect(403);
    await member.post('/api/v1/suggestions/77777777-7777-4777-8777-777777777701/approve').send({}).expect(403);

    const manager = await loginAs('producer@houseboat.example');
    await manager.get('/api/v1/suggestions/not-a-uuid').expect(400);
    await manager.get('/api/v1/suggestions/00000000-0000-4000-8000-000000000000').expect(404);
    await manager
      .post('/api/v1/suggestions/00000000-0000-4000-8000-000000000000/approve')
      .send({ tasks: [{ title: 'x' }] })
      .expect(400);
  });
});
