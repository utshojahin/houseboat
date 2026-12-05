import { Injectable } from '@nestjs/common';
import { MilestoneStatus, ProjectStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const ACTIVE_PROJECT_STATUSES: ProjectStatus[] = [
  ProjectStatus.PRE_PRODUCTION,
  ProjectStatus.IN_PRODUCTION,
  ProjectStatus.POST_PRODUCTION,
  ProjectStatus.ON_HOLD,
];

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(now: Date = new Date()) {
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const sevenDaysAhead = new Date(startOfToday.getTime() + 7 * 86400000);
    const fourteenDaysAhead = new Date(startOfToday.getTime() + 14 * 86400000);

    const [
      activeProjectsCount,
      openTasksCount,
      overdueTasksCount,
      upcomingDeadlinesCount,
      pendingSuggestionsCount,
      statusGroups,
      activeProjects,
      overdueTasks,
      upcomingDeadlines,
      recentActivity,
    ] = await Promise.all([
      this.prisma.project.count({
        where: {
          archivedAt: null,
          status: { in: ACTIVE_PROJECT_STATUSES },
        },
      }),
      this.prisma.task.count({
        where: {
          archivedAt: null,
          status: { not: TaskStatus.DONE },
        },
      }),
      this.prisma.task.count({
        where: {
          archivedAt: null,
          status: { not: TaskStatus.DONE },
          dueDate: { lt: now },
        },
      }),
      this.prisma.task.count({
        where: {
          archivedAt: null,
          status: { not: TaskStatus.DONE },
          dueDate: { gte: startOfToday, lte: sevenDaysAhead },
        },
      }),
      this.prisma.aISuggestion.count({
        where: { reviewStatus: 'PENDING' },
      }),
      this.prisma.project.groupBy({
        by: ['status'],
        where: {
          archivedAt: null,
          status: { not: ProjectStatus.ARCHIVED },
        },
        _count: { _all: true },
      }),
      this.prisma.project.findMany({
        where: {
          archivedAt: null,
          status: { in: ACTIVE_PROJECT_STATUSES },
        },
        orderBy: [{ dueDate: 'asc' }, { updatedAt: 'desc' }],
        take: 6,
        include: {
          owner: { select: { id: true, name: true } },
          milestones: { select: { id: true, status: true } },
          _count: { select: { tasks: { where: { archivedAt: null } } } },
        },
      }),
      this.prisma.task.findMany({
        where: {
          archivedAt: null,
          status: { not: TaskStatus.DONE },
          dueDate: { lt: now },
        },
        orderBy: [{ dueDate: 'asc' }],
        take: 5,
        include: {
          project: { select: { id: true, code: true, title: true } },
          assignee: { select: { id: true, name: true } },
        },
      }),
      this.prisma.task.findMany({
        where: {
          archivedAt: null,
          status: { not: TaskStatus.DONE },
          dueDate: { gte: now, lte: fourteenDaysAhead },
        },
        orderBy: [{ dueDate: 'asc' }],
        take: 6,
        include: {
          project: { select: { id: true, code: true, title: true } },
          assignee: { select: { id: true, name: true } },
        },
      }),
      this.prisma.activityLog.findMany({
        orderBy: [{ createdAt: 'desc' }],
        take: 8,
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
      }),
    ]);

    const statusCountMap = new Map<ProjectStatus, number>();
    for (const group of statusGroups) {
      statusCountMap.set(group.status, group._count._all);
    }

    const projectsByStatus = [
      ProjectStatus.PRE_PRODUCTION,
      ProjectStatus.IN_PRODUCTION,
      ProjectStatus.POST_PRODUCTION,
      ProjectStatus.ON_HOLD,
      ProjectStatus.COMPLETED,
    ].map((status) => ({
      status,
      count: statusCountMap.get(status) ?? 0,
    }));

    return {
      generatedAt: now.toISOString(),
      metrics: {
        activeProjectsCount,
        openTasksCount,
        overdueTasksCount,
        upcomingDeadlinesCount,
        pendingSuggestionsCount,
      },
      projectsByStatus,
      activeProjects: activeProjects.map((project) => ({
        id: project.id,
        code: project.code,
        title: project.title,
        status: project.status,
        priority: project.priority,
        owner: project.owner,
        dueDate: project.dueDate,
        tasksCount: project._count.tasks,
        milestoneSummary: {
          total: project.milestones.length,
          completed: project.milestones.filter(
            (m) => m.status === MilestoneStatus.COMPLETED,
          ).length,
        },
      })),
      overdueTasks,
      upcomingDeadlines,
      recentActivity,
    };
  }
}
