import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AIReviewStatus, PriorityLevel, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/roles.config';
import { getRequestId } from '../common/context/request-context';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { TasksService } from '../tasks/tasks.service';
import type { ApproveSuggestionDto } from './dto/approve-suggestion.dto';
import type { ListSuggestionsQueryDto } from './dto/list-suggestions.query.dto';
import type { RejectSuggestionDto } from './dto/reject-suggestion.dto';

const USER_SELECT = { id: true, name: true, email: true } as const;

interface ProposalProject {
  title: string;
  summary: string;
  priority: PriorityLevel;
  clientRequirements: string[];
  objectives: string[];
  deliverables: string[];
  assumptions: string[];
  risks: string[];
  sourceName: string | null;
}

interface ProposalMilestone {
  title: string;
  description?: string;
  dueDate?: string;
}

interface ProposalTask {
  title: string;
  description?: string;
  priority?: PriorityLevel;
}

interface Proposal {
  project: ProposalProject;
  milestones: ProposalMilestone[];
  tasks: ProposalTask[];
}

@Injectable()
export class SuggestionsService {
  private readonly logger = new Logger(SuggestionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly tasks: TasksService,
  ) {}

  async listSuggestions(query: ListSuggestionsQueryDto) {
    const where: Prisma.AISuggestionWhereInput = query.status
      ? { reviewStatus: query.status }
      : {};

    const items = await this.prisma.aISuggestion.findMany({
      where,
      orderBy: [{ reviewStatus: 'asc' }, { createdAt: 'desc' }],
      take: 50,
      include: {
        aiJob: {
          select: {
            id: true,
            sourceName: true,
            status: true,
            createdAt: true,
            submittedBy: { select: USER_SELECT },
          },
        },
        reviewedBy: { select: USER_SELECT },
      },
    });

    return { items };
  }

  async getSuggestion(id: string) {
    const suggestion = await this.prisma.aISuggestion.findUnique({
      where: { id },
      include: {
        aiJob: {
          include: { submittedBy: { select: USER_SELECT } },
        },
        reviewedBy: { select: USER_SELECT },
        approvedProject: {
          select: { id: true, code: true, title: true, status: true },
        },
      },
    });

    if (!suggestion) {
      throw new NotFoundException('AI suggestion not found.');
    }

    return { suggestion };
  }

  /**
   * Explicit, authorized approval. This is the only path that turns an AI
   * proposal into Projects, Milestones and Tasks — and it does so exclusively
   * through the Projects and Tasks business services.
   */
  async approveSuggestion(
    id: string,
    dto: ApproveSuggestionDto,
    actor: AuthenticatedUser,
  ) {
    const suggestion = await this.prisma.aISuggestion.findUnique({
      where: { id },
      include: { aiJob: { select: { id: true, sourceName: true } } },
    });

    if (!suggestion) {
      throw new NotFoundException('AI suggestion not found.');
    }

    if (suggestion.reviewStatus !== AIReviewStatus.PENDING) {
      throw new ConflictException('This suggestion has already been reviewed.');
    }

    const proposal = readProposal(suggestion.proposedProject, suggestion.proposedTasks);

    const projectTitle = (dto.projectTitle ?? proposal.project.title).trim();
    const projectDescription = (
      dto.projectDescription ?? buildProjectDescription(proposal.project)
    ).slice(0, 4000);
    const priority = dto.priority ?? proposal.project.priority;
    const ownerId = dto.ownerId ?? actor.id;

    const milestones = (
      dto.milestones ??
      proposal.milestones.map((milestone) => ({
        title: milestone.title,
        description: milestone.description,
        dueDate: milestone.dueDate,
      }))
    ).filter((milestone) => milestone.title.trim().length >= 2);

    const tasks = (
      dto.tasks ??
      proposal.tasks.map((task) => ({
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: undefined,
        assigneeId: undefined,
      }))
    ).filter((task) => task.title.trim().length >= 2);

    // Atomic claim: guarantees a single approval wins even under concurrent
    // requests, so duplicate submissions can never create duplicate records.
    const claimed = await this.prisma.aISuggestion.updateMany({
      where: { id, reviewStatus: AIReviewStatus.PENDING },
      data: {
        reviewStatus: AIReviewStatus.APPROVED,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewNotes: dto.notes ?? null,
      },
    });

    if (claimed.count !== 1) {
      throw new ConflictException('This suggestion has already been reviewed.');
    }

    let projectId: string | null = null;
    try {
      const { project } = await this.projects.createProject(
        {
          title: projectTitle,
          description: projectDescription,
          priority,
          ownerId,
          startDate: dto.startDate,
          dueDate: dto.dueDate,
        },
        actor,
      );
      projectId = project.id;

      let sortOrder = 1;
      for (const milestone of milestones) {
        await this.projects.createMilestone(
          project.id,
          {
            title: milestone.title,
            description: milestone.description,
            dueDate: milestone.dueDate,
            sortOrder: sortOrder++,
          },
          actor,
        );
      }

      for (const task of tasks) {
        await this.tasks.createTask(
          {
            projectId: project.id,
            title: task.title,
            description: task.description,
            priority: task.priority,
            dueDate: task.dueDate ?? null,
            assigneeId: task.assigneeId ?? null,
          },
          actor,
        );
      }

      const updated = await this.prisma.aISuggestion.update({
        where: { id },
        data: { approvedProjectId: project.id },
      });

      await this.recordActivity(actor.id, id, 'AI_SUGGESTION_APPROVED', {
        aiJobId: suggestion.aiJobId,
        projectId: project.id,
        milestonesCreated: milestones.length,
        tasksCreated: tasks.length,
      });

      return {
        suggestion: updated,
        project,
        created: { milestones: milestones.length, tasks: tasks.length },
      };
    } catch (error) {
      // Best-effort rollback: never leave a half-created project behind, and
      // release the claim so the manager can retry.
      if (projectId) {
        await this.prisma.project
          .delete({ where: { id: projectId } })
          .catch(() => undefined);
      }
      await this.prisma.aISuggestion
        .updateMany({
          where: {
            id,
            reviewStatus: AIReviewStatus.APPROVED,
            approvedProjectId: null,
          },
          data: {
            reviewStatus: AIReviewStatus.PENDING,
            reviewedById: null,
            reviewedAt: null,
            reviewNotes: null,
          },
        })
        .catch(() => undefined);
      this.logger.warn(`Approval failed for suggestion ${id}; rolled back claim.`);
      throw error;
    }
  }

  async rejectSuggestion(
    id: string,
    dto: RejectSuggestionDto,
    actor: AuthenticatedUser,
  ) {
    const suggestion = await this.prisma.aISuggestion.findUnique({
      where: { id },
      select: { id: true, aiJobId: true, reviewStatus: true },
    });

    if (!suggestion) {
      throw new NotFoundException('AI suggestion not found.');
    }

    if (suggestion.reviewStatus !== AIReviewStatus.PENDING) {
      throw new ConflictException('This suggestion has already been reviewed.');
    }

    const claimed = await this.prisma.aISuggestion.updateMany({
      where: { id, reviewStatus: AIReviewStatus.PENDING },
      data: {
        reviewStatus: AIReviewStatus.REJECTED,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewNotes: dto.notes ?? null,
      },
    });

    if (claimed.count !== 1) {
      throw new ConflictException('This suggestion has already been reviewed.');
    }

    await this.recordActivity(actor.id, id, 'AI_SUGGESTION_REJECTED', {
      aiJobId: suggestion.aiJobId,
      hasNotes: Boolean(dto.notes),
    });

    const updated = await this.prisma.aISuggestion.findUnique({ where: { id } });
    return { suggestion: updated };
  }

  private async recordActivity(
    actorId: string,
    suggestionId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    const correlationId = getRequestId();
    const enriched: Prisma.InputJsonValue =
      correlationId && typeof metadata === 'object' && metadata !== null && !Array.isArray(metadata)
        ? { ...(metadata as Record<string, unknown>), correlationId }
        : metadata;

    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType: 'AISuggestion',
        entityId: suggestionId,
        action,
        metadata: enriched,
      },
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function asPriority(value: unknown): PriorityLevel {
  return value === PriorityLevel.LOW ||
    value === PriorityLevel.HIGH ||
    value === PriorityLevel.URGENT
    ? value
    : PriorityLevel.MEDIUM;
}

function asOptionalIso(value: unknown): string | undefined {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? value
    : undefined;
}

/**
 * Defensive reader for stored AI proposal JSON. The proposal is untrusted until
 * it has been re-validated here, so every field is coerced to a safe shape.
 */
function readProposal(
  proposedProject: Prisma.JsonValue,
  proposedTasks: Prisma.JsonValue,
): Proposal {
  const project = isRecord(proposedProject) ? proposedProject : {};
  const tasks = isRecord(proposedTasks) ? proposedTasks : {};

  const milestones: ProposalMilestone[] = asRecordArray(tasks.milestones)
    .map((milestone) => {
      const description = asString(milestone.description);
      const dueDate = asOptionalIso(milestone.dueDate);
      return {
        title: asString(milestone.title),
        ...(description ? { description } : {}),
        ...(dueDate ? { dueDate } : {}),
      };
    })
    .filter((milestone) => milestone.title.length >= 2);

  const draftTasks: ProposalTask[] = asRecordArray(tasks.tasks)
    .map((task) => {
      const description = asString(task.description);
      return {
        title: asString(task.title),
        ...(description ? { description } : {}),
        ...(task.priority !== undefined ? { priority: asPriority(task.priority) } : {}),
      };
    })
    .filter((task) => task.title.length >= 2);

  return {
    project: {
      title: asString(project.title) || 'Untitled AI proposal',
      summary: asString(project.summary),
      priority: asPriority(project.priority),
      clientRequirements: asStringArray(project.clientRequirements),
      objectives: asStringArray(project.objectives),
      deliverables: asStringArray(project.deliverables),
      assumptions: asStringArray(project.assumptions),
      risks: asStringArray(project.risks),
      sourceName: typeof project.sourceName === 'string' ? project.sourceName : null,
    },
    milestones,
    tasks: draftTasks,
  };
}

function buildProjectDescription(project: ProposalProject): string {
  const sections: string[] = [];
  if (project.summary) {
    sections.push(project.summary);
  }

  const pushList = (heading: string, items: string[]) => {
    if (items.length > 0) {
      sections.push(`${heading}:\n${items.map((item) => `- ${item}`).join('\n')}`);
    }
  };

  pushList('Objectives', project.objectives);
  pushList('Deliverables', project.deliverables);
  pushList('Client requirements', project.clientRequirements);
  pushList('Assumptions', project.assumptions);
  pushList('Risks', project.risks);

  if (project.sourceName) {
    sections.push(`Source brief: ${project.sourceName}`);
  }

  return sections.join('\n\n').slice(0, 4000);
}
