import { apiRequest } from './api-client';
import type { ApiPriorityLevel, ApiProjectStatus, ApiTaskStatus } from './enum-labels';

export interface DashboardMetrics {
  activeProjectsCount: number;
  openTasksCount: number;
  overdueTasksCount: number;
  upcomingDeadlinesCount: number;
  pendingSuggestionsCount: number;
}

export interface DashboardProjectStatusCount {
  status: ApiProjectStatus;
  count: number;
}

export interface DashboardProjectRow {
  id: string;
  code: string | null;
  title: string;
  status: ApiProjectStatus;
  priority: ApiPriorityLevel;
  owner: { id: string; name: string };
  dueDate: string | null;
  tasksCount: number;
  milestoneSummary: {
    total: number;
    completed: number;
  };
}

export interface DashboardTaskItem {
  id: string;
  projectId: string;
  title: string;
  status: ApiTaskStatus;
  priority: ApiPriorityLevel;
  dueDate: string | null;
  project: { id: string; code: string | null; title: string };
  assignee: { id: string; name: string } | null;
}

export interface DashboardActivityItem {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string; role: string } | null;
}

export interface DashboardOverviewResponse {
  generatedAt: string;
  metrics: DashboardMetrics;
  projectsByStatus: DashboardProjectStatusCount[];
  activeProjects: DashboardProjectRow[];
  overdueTasks: DashboardTaskItem[];
  upcomingDeadlines: DashboardTaskItem[];
  recentActivity: DashboardActivityItem[];
}

export async function getDashboardApi(): Promise<DashboardOverviewResponse> {
  return apiRequest('/dashboard', {
    method: 'GET',
    cache: 'no-store',
  });
}
