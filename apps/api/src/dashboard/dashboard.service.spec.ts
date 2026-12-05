import { MilestoneStatus, PriorityLevel, ProjectStatus } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let prisma: {
    project: { count: jest.Mock; groupBy: jest.Mock; findMany: jest.Mock };
    task: { count: jest.Mock; findMany: jest.Mock };
    aISuggestion: { count: jest.Mock };
    activityLog: { findMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      project: {
        count: jest.fn(),
        groupBy: jest.fn(),
        findMany: jest.fn(),
      },
      task: {
        count: jest.fn(),
        findMany: jest.fn(),
      },
      aISuggestion: {
        count: jest.fn(),
      },
      activityLog: {
        findMany: jest.fn(),
      },
    };

    service = new DashboardService(prisma as unknown as PrismaService);
  });

  it('aggregates metrics, status distribution, and milestone progress from persisted records', async () => {
    prisma.project.count.mockResolvedValue(3);
    prisma.task.count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);
    prisma.aISuggestion.count.mockResolvedValue(1);
    prisma.project.groupBy.mockResolvedValue([
      { status: ProjectStatus.IN_PRODUCTION, _count: { _all: 2 } },
      { status: ProjectStatus.POST_PRODUCTION, _count: { _all: 1 } },
    ]);
    prisma.project.findMany.mockResolvedValue([
      {
        id: 'prj-1',
        code: 'HB-204',
        title: 'North Pier Campaign',
        status: ProjectStatus.IN_PRODUCTION,
        priority: PriorityLevel.HIGH,
        owner: { id: 'usr-1', name: 'Maya Lin' },
        dueDate: new Date('2026-12-18T18:00:00.000Z'),
        milestones: [
          { id: 'ms-1', status: MilestoneStatus.COMPLETED },
          { id: 'ms-2', status: MilestoneStatus.IN_PROGRESS },
        ],
        _count: { tasks: 4 },
      },
    ]);
    prisma.task.findMany.mockResolvedValue([]);
    prisma.activityLog.findMany.mockResolvedValue([]);

    const result = await service.getOverview(new Date('2026-12-05T12:00:00.000Z'));

    expect(result.metrics).toEqual({
      activeProjectsCount: 3,
      openTasksCount: 5,
      overdueTasksCount: 1,
      upcomingDeadlinesCount: 2,
      pendingSuggestionsCount: 1,
    });
    expect(result.activeProjects[0]?.milestoneSummary).toEqual({
      total: 2,
      completed: 1,
    });
    expect(result.projectsByStatus).toEqual([
      { status: ProjectStatus.PRE_PRODUCTION, count: 0 },
      { status: ProjectStatus.IN_PRODUCTION, count: 2 },
      { status: ProjectStatus.POST_PRODUCTION, count: 1 },
      { status: ProjectStatus.ON_HOLD, count: 0 },
      { status: ProjectStatus.COMPLETED, count: 0 },
    ]);
  });

  it('returns clean zeroed metrics and empty lists when no records exist', async () => {
    prisma.project.count.mockResolvedValue(0);
    prisma.task.count.mockResolvedValue(0);
    prisma.aISuggestion.count.mockResolvedValue(0);
    prisma.project.groupBy.mockResolvedValue([]);
    prisma.project.findMany.mockResolvedValue([]);
    prisma.task.findMany.mockResolvedValue([]);
    prisma.activityLog.findMany.mockResolvedValue([]);

    const result = await service.getOverview();

    expect(result.metrics.activeProjectsCount).toBe(0);
    expect(result.activeProjects).toEqual([]);
    expect(result.overdueTasks).toEqual([]);
    expect(result.upcomingDeadlines).toEqual([]);
    expect(result.recentActivity).toEqual([]);
  });
});
