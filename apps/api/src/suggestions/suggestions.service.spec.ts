import { ConflictException, NotFoundException } from '@nestjs/common';
import { AIReviewStatus, PriorityLevel } from '@prisma/client';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import type { ProjectsService } from '../projects/projects.service';
import type { TasksService } from '../tasks/tasks.service';
import { SuggestionsService } from './suggestions.service';

const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const JOB_ID = '66666666-6666-4666-8666-666666666601';
const SUGGESTION_ID = '77777777-7777-4777-8777-777777777701';
const PROJECT_ID = '88888888-8888-4888-8888-888888888801';

const managerActor: AuthenticatedUser = {
  id: MANAGER_ID,
  name: 'Maya Lin',
  email: 'producer@houseboat.example',
  role: Role.MANAGER,
  roleLabel: 'Manager / Producer',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

const proposedProject = {
  title: 'Harbor Launch Campaign',
  priority: 'HIGH',
  summary: 'A 60-second synthetic harbor launch spot with two social cutdowns.',
  clientRequirements: ['Delivery before the seasonal window'],
  objectives: ['Raise awareness of the new marina'],
  deliverables: ['60s hero film', 'Two 15s cutdowns'],
  assumptions: ['Client supplies licensed score'],
  risks: ['Tight post-production timeline'],
  sourceName: 'marina-brief.txt',
};

const proposedTasks = {
  milestones: [{ title: 'Script approval' }, { title: 'Principal photography' }],
  tasks: [
    { title: 'Write shooting script', priority: 'HIGH' },
    { title: 'Book camera crew' },
  ],
};

function pendingSuggestion() {
  return {
    id: SUGGESTION_ID,
    aiJobId: JOB_ID,
    reviewStatus: AIReviewStatus.PENDING,
    proposedProject,
    proposedTasks,
  };
}

describe('SuggestionsService', () => {
  let service: SuggestionsService;
  let prisma: {
    aISuggestion: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      update: jest.Mock;
    };
    activityLog: { create: jest.Mock };
    project: { delete: jest.Mock };
  };
  let projects: { createProject: jest.Mock; createMilestone: jest.Mock };
  let tasks: { createTask: jest.Mock };

  beforeEach(() => {
    prisma = {
      aISuggestion: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn(),
      },
      activityLog: { create: jest.fn().mockResolvedValue({}) },
      project: { delete: jest.fn().mockResolvedValue({}) },
    };
    projects = {
      createProject: jest.fn().mockResolvedValue({
        project: { id: PROJECT_ID, title: 'Harbor Launch Campaign' },
      }),
      createMilestone: jest.fn().mockResolvedValue({ milestone: { id: 'milestone-1' } }),
    };
    tasks = {
      createTask: jest.fn().mockResolvedValue({ task: { id: 'task-1' } }),
    };

    service = new SuggestionsService(
      prisma as unknown as PrismaService,
      projects as unknown as ProjectsService,
      tasks as unknown as TasksService,
    );
  });

  it('lists suggestions filtered by review status', async () => {
    await service.listSuggestions({ status: AIReviewStatus.PENDING });
    expect(prisma.aISuggestion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { reviewStatus: AIReviewStatus.PENDING } }),
    );
  });

  it('throws NotFound when the suggestion does not exist', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(null);
    await expect(service.getSuggestion(SUGGESTION_ID)).rejects.toThrow(NotFoundException);
  });

  it('approves a suggestion by creating project, milestones and tasks through business services', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(pendingSuggestion());
    prisma.aISuggestion.update.mockResolvedValue({
      id: SUGGESTION_ID,
      reviewStatus: AIReviewStatus.APPROVED,
      approvedProjectId: PROJECT_ID,
    });

    const result = await service.approveSuggestion(SUGGESTION_ID, {}, managerActor);

    expect(prisma.aISuggestion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SUGGESTION_ID, reviewStatus: AIReviewStatus.PENDING },
      }),
    );
    expect(projects.createProject).toHaveBeenCalledTimes(1);
    expect(projects.createProject).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Harbor Launch Campaign', ownerId: MANAGER_ID }),
      managerActor,
    );
    expect(projects.createMilestone).toHaveBeenCalledTimes(2);
    expect(tasks.createTask).toHaveBeenCalledTimes(2);
    expect(prisma.aISuggestion.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { approvedProjectId: PROJECT_ID } }),
    );
    expect(prisma.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'AI_SUGGESTION_APPROVED' }),
      }),
    );
    expect(result.created).toEqual({ milestones: 2, tasks: 2 });
  });

  it('applies manager edits to the project and task list on approval', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(pendingSuggestion());
    prisma.aISuggestion.update.mockResolvedValue({
      id: SUGGESTION_ID,
      reviewStatus: AIReviewStatus.APPROVED,
    });

    await service.approveSuggestion(
      SUGGESTION_ID,
      {
        projectTitle: 'Edited Harbor Campaign',
        priority: PriorityLevel.LOW,
        tasks: [{ title: 'Only the edited task' }],
      },
      managerActor,
    );

    expect(projects.createProject).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Edited Harbor Campaign', priority: PriorityLevel.LOW }),
      managerActor,
    );
    expect(tasks.createTask).toHaveBeenCalledTimes(1);
    expect(tasks.createTask).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Only the edited task', projectId: PROJECT_ID }),
      managerActor,
    );
    // Milestones fall back to the proposal when not edited.
    expect(projects.createMilestone).toHaveBeenCalledTimes(2);
  });

  it('rejects approval of an already-reviewed suggestion without creating records', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue({
      ...pendingSuggestion(),
      reviewStatus: AIReviewStatus.APPROVED,
    });

    await expect(
      service.approveSuggestion(SUGGESTION_ID, {}, managerActor),
    ).rejects.toThrow(ConflictException);
    expect(projects.createProject).not.toHaveBeenCalled();
    expect(prisma.aISuggestion.updateMany).not.toHaveBeenCalled();
  });

  it('rejects approval when the atomic claim loses a race to another reviewer', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(pendingSuggestion());
    prisma.aISuggestion.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.approveSuggestion(SUGGESTION_ID, {}, managerActor),
    ).rejects.toThrow(ConflictException);
    expect(projects.createProject).not.toHaveBeenCalled();
  });

  it('rolls the claim back to PENDING when project creation fails', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(pendingSuggestion());
    projects.createProject.mockRejectedValue(new Error('owner inactive'));

    await expect(
      service.approveSuggestion(SUGGESTION_ID, {}, managerActor),
    ).rejects.toThrow('owner inactive');

    expect(prisma.project.delete).not.toHaveBeenCalled();
    expect(prisma.aISuggestion.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.aISuggestion.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reviewStatus: AIReviewStatus.PENDING }),
      }),
    );
  });

  it('deletes the created project and rolls back when task creation fails', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue(pendingSuggestion());
    tasks.createTask.mockRejectedValue(new Error('assignee inactive'));

    await expect(
      service.approveSuggestion(SUGGESTION_ID, {}, managerActor),
    ).rejects.toThrow('assignee inactive');

    expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: PROJECT_ID } });
    expect(prisma.aISuggestion.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reviewStatus: AIReviewStatus.PENDING }),
      }),
    );
  });

  it('rejects a suggestion and records an audit event', async () => {
    prisma.aISuggestion.findUnique
      .mockResolvedValueOnce({
        id: SUGGESTION_ID,
        aiJobId: JOB_ID,
        reviewStatus: AIReviewStatus.PENDING,
      })
      .mockResolvedValueOnce({
        id: SUGGESTION_ID,
        reviewStatus: AIReviewStatus.REJECTED,
      });

    const result = await service.rejectSuggestion(
      SUGGESTION_ID,
      { notes: 'Scope unclear' },
      managerActor,
    );

    expect(prisma.aISuggestion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SUGGESTION_ID, reviewStatus: AIReviewStatus.PENDING },
        data: expect.objectContaining({ reviewStatus: AIReviewStatus.REJECTED }),
      }),
    );
    expect(prisma.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'AI_SUGGESTION_REJECTED' }),
      }),
    );
    expect(result.suggestion?.reviewStatus).toBe(AIReviewStatus.REJECTED);
  });

  it('rejects rejection of an already-reviewed suggestion', async () => {
    prisma.aISuggestion.findUnique.mockResolvedValue({
      id: SUGGESTION_ID,
      aiJobId: JOB_ID,
      reviewStatus: AIReviewStatus.REJECTED,
    });

    await expect(
      service.rejectSuggestion(SUGGESTION_ID, {}, managerActor),
    ).rejects.toThrow(ConflictException);
    expect(prisma.aISuggestion.updateMany).not.toHaveBeenCalled();
  });
});
