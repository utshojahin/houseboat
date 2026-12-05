import {
  AIJobStatus,
  AIReviewStatus,
  MilestoneStatus,
  PriorityLevel,
  PrismaClient,
  ProjectStatus,
  TaskStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run synthetic seed in production.');
  }

  const rawPassword = process.env.DEV_SEED_PASSWORD?.trim() || 'HouseBoatDev!2026';
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  const adminId = '11111111-1111-4111-8111-111111111101';
  const producerId = '11111111-1111-4111-8111-111111111102';
  const memberId = '11111111-1111-4111-8111-111111111103';
  const inactiveId = '11111111-1111-4111-8111-111111111104';

  const users = [
    {
      id: adminId,
      name: 'Alex Mercer',
      email: 'admin@houseboat.example',
      role: UserRole.ADMIN,
      jobTitle: 'Executive Producer',
      department: 'Production Management',
      isActive: true,
    },
    {
      id: producerId,
      name: 'Maya Lin',
      email: 'producer@houseboat.example',
      role: UserRole.MANAGER,
      jobTitle: 'Senior Line Producer',
      department: 'Commercial Unit',
      isActive: true,
    },
    {
      id: memberId,
      name: 'Samira Patel',
      email: 'member@houseboat.example',
      role: UserRole.TEAM_MEMBER,
      jobTitle: 'Lead Re-Recording Mixer',
      department: 'Post-Production Audio',
      isActive: true,
    },
    {
      id: inactiveId,
      name: 'Nadia Kowalski',
      email: 'inactive@houseboat.example',
      role: UserRole.TEAM_MEMBER,
      jobTitle: 'Archival Researcher',
      department: 'Research & Clearance',
      isActive: false,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash,
        role: user.role,
        jobTitle: user.jobTitle,
        department: user.department,
        isActive: user.isActive,
      },
      create: {
        ...user,
        passwordHash,
      },
    });
  }

  const project1Id = '22222222-2222-4222-8222-222222222201';
  const project2Id = '22222222-2222-4222-8222-222222222202';
  const project3Id = '22222222-2222-4222-8222-222222222203';

  await prisma.project.upsert({
    where: { id: project1Id },
    update: {},
    create: {
      id: project1Id,
      code: 'HB-204',
      title: 'North Pier Autumn Campaign Film',
      description:
        'Synthetic commercial film production spanning harbor shoot days, wardrobe continuity, and editorial cutdowns.',
      status: ProjectStatus.IN_PRODUCTION,
      priority: PriorityLevel.HIGH,
      ownerId: producerId,
      startDate: new Date('2026-11-10T09:00:00.000Z'),
      dueDate: new Date('2026-12-18T18:00:00.000Z'),
    },
  });

  await prisma.project.upsert({
    where: { id: project2Id },
    update: {},
    create: {
      id: project2Id,
      code: 'HB-207',
      title: 'Coastal Grid Documentary — Ep. 02',
      description:
        'Synthetic documentary post-production pipeline covering picture lock, color grading, and 5.1 stem mix.',
      status: ProjectStatus.POST_PRODUCTION,
      priority: PriorityLevel.HIGH,
      ownerId: adminId,
      startDate: new Date('2026-10-18T09:00:00.000Z'),
      dueDate: new Date('2026-12-12T18:00:00.000Z'),
    },
  });

  await prisma.project.upsert({
    where: { id: project3Id },
    update: {},
    create: {
      id: project3Id,
      code: 'HB-211',
      title: 'Solstice Audio Brand Anthem',
      description:
        'Synthetic soundstage production in pre-production clearance and shot-list planning.',
      status: ProjectStatus.PRE_PRODUCTION,
      priority: PriorityLevel.MEDIUM,
      ownerId: producerId,
      startDate: new Date('2026-11-28T09:00:00.000Z'),
      dueDate: new Date('2027-01-09T18:00:00.000Z'),
    },
  });

  const milestone1Id = '33333333-3333-4333-8333-333333333301';
  const milestone2Id = '33333333-3333-4333-8333-333333333302';
  const milestone3Id = '33333333-3333-4333-8333-333333333303';

  await prisma.milestone.upsert({
    where: { id: milestone1Id },
    update: {},
    create: {
      id: milestone1Id,
      projectId: project1Id,
      title: 'Principal Shoot Wrap',
      description: 'Complete all harbor unit camera packages and safety sign-offs.',
      dueDate: new Date('2026-12-08T18:00:00.000Z'),
      status: MilestoneStatus.IN_PROGRESS,
      sortOrder: 1,
    },
  });

  await prisma.milestone.upsert({
    where: { id: milestone2Id },
    update: {},
    create: {
      id: milestone2Id,
      projectId: project2Id,
      title: 'Final 5.1 Sound Mix & Broadcast QC',
      description: 'Deliver broadcast-compliant audio stems and QC report.',
      dueDate: new Date('2026-12-10T18:00:00.000Z'),
      status: MilestoneStatus.IN_PROGRESS,
      sortOrder: 1,
    },
  });

  await prisma.milestone.upsert({
    where: { id: milestone3Id },
    update: {},
    create: {
      id: milestone3Id,
      projectId: project3Id,
      title: 'Location & Talent Clearance',
      description: 'Finalize studio booking and synthetic release forms.',
      dueDate: new Date('2026-12-15T18:00:00.000Z'),
      status: MilestoneStatus.PLANNED,
      sortOrder: 1,
    },
  });

  const task1Id = '44444444-4444-4444-8444-444444444401';
  const task2Id = '44444444-4444-4444-8444-444444444402';
  const task3Id = '44444444-4444-4444-8444-444444444403';

  await prisma.task.upsert({
    where: { id: task1Id },
    update: {},
    create: {
      id: task1Id,
      projectId: project2Id,
      title: 'Deliver final 5.1 stem mix for archival broadcast',
      description: 'Export dialogue, music, and effects stems at -24 LKFS.',
      status: TaskStatus.IN_PROGRESS,
      priority: PriorityLevel.HIGH,
      assigneeId: memberId,
      createdById: adminId,
      dueDate: new Date('2026-12-03T17:00:00.000Z'),
    },
  });

  await prisma.task.upsert({
    where: { id: task2Id },
    update: {},
    create: {
      id: task2Id,
      projectId: project1Id,
      title: 'Confirm harbor permit extension for dusk unit',
      description: 'Coordinate synthetic dock schedule addendum before Day 3 call sheet.',
      status: TaskStatus.IN_PROGRESS,
      priority: PriorityLevel.HIGH,
      assigneeId: producerId,
      createdById: adminId,
      dueDate: new Date('2026-12-06T17:00:00.000Z'),
    },
  });

  await prisma.task.upsert({
    where: { id: task3Id },
    update: {},
    create: {
      id: task3Id,
      projectId: project1Id,
      title: 'Approve wardrobe continuity stills for Scene 4',
      description: 'Verify jacket and prop match across morning and dusk pickups.',
      status: TaskStatus.DONE,
      priority: PriorityLevel.LOW,
      assigneeId: memberId,
      createdById: producerId,
      dueDate: new Date('2026-12-02T17:00:00.000Z'),
    },
  });

  const doc1Id = '55555555-5555-4555-8555-555555555501';
  await prisma.projectDocument.upsert({
    where: { id: doc1Id },
    update: {},
    create: {
      id: doc1Id,
      projectId: project1Id,
      taskId: task2Id,
      fileName: 'synthetic-north-pier-call-sheet-v1.pdf',
      mimeType: 'application/pdf',
      size: 245760,
      storageKey: 'projects/hb-204/synthetic-north-pier-call-sheet-v1.pdf',
      uploadedById: producerId,
    },
  });

  const aiJob1Id = '66666666-6666-4666-8666-666666666601';
  await prisma.aIJob.upsert({
    where: { id: aiJob1Id },
    update: {},
    create: {
      id: aiJob1Id,
      submittedById: producerId,
      sourceName: 'synthetic-brief-marina-launch.pdf',
      idempotencyKey: 'seed-brief-marina-launch-v1',
      status: AIJobStatus.COMPLETED,
      extractedData: {
        title: 'Marina Electric Ferry Launch Spot (60s)',
        objectives: [
          'Showcase zero-emission harbor transit',
          'Deliver 60s hero film and two 15s vertical cutdowns',
        ],
        risks: ['Harbor weather window sensitivity'],
      },
    },
  });

  const suggestion1Id = '77777777-7777-4777-8777-777777777701';
  await prisma.aISuggestion.upsert({
    where: { id: suggestion1Id },
    update: {},
    create: {
      id: suggestion1Id,
      aiJobId: aiJob1Id,
      proposedProject: {
        title: 'Marina Electric Ferry Launch Spot (60s)',
        priority: 'HIGH',
        summary:
          'Single-day harbor shoot plus two motion-graphics deliverables requiring maritime safety clearance.',
      },
      proposedTasks: [
        { title: 'Secure maritime safety clearance', priority: 'HIGH' },
        { title: 'Assemble 60s rough cut and motion graphics', priority: 'MEDIUM' },
      ],
      reviewStatus: AIReviewStatus.PENDING,
    },
  });

  const log1Id = '88888888-8888-4888-8888-888888888801';
  await prisma.activityLog.upsert({
    where: { id: log1Id },
    update: {},
    create: {
      id: log1Id,
      actorId: adminId,
      entityType: 'Project',
      entityId: project1Id,
      action: 'SEEDED_DEMO_PROJECT',
      metadata: { code: 'HB-204', synthetic: true },
    },
  });

  console.log('Seeded synthetic HouseBoat development data cleanly.');
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
