import { apiRequest } from './api-client';
import type {
  ApiPriorityLevel,
  ApiTaskDueFilter,
  ApiTaskStatus,
} from './enum-labels';

export interface TaskUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  jobTitle: string | null;
}

export interface TaskProjectSummary {
  id: string;
  code: string | null;
  title: string;
  status: string;
}

export interface TaskRecord {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: ApiTaskStatus;
  priority: ApiPriorityLevel;
  assigneeId: string | null;
  createdById: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  isOverdue: boolean;
  project: TaskProjectSummary;
  assignee: TaskUserSummary | null;
  createdBy: TaskUserSummary;
}

export interface TaskActivityItem {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string; role: string } | null;
}

export interface PaginatedTasksResponse {
  items: TaskRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ListTasksParams {
  search?: string;
  projectId?: string;
  assigneeId?: string;
  unassignedOnly?: boolean;
  status?: ApiTaskStatus | '';
  priority?: ApiPriorityLevel | '';
  dueFilter?: ApiTaskDueFilter | '';
  includeArchived?: boolean;
  page?: number;
  limit?: number;
}

export interface SaveTaskPayload {
  projectId: string;
  title: string;
  description?: string | null;
  status?: ApiTaskStatus;
  priority?: ApiPriorityLevel;
  assigneeId?: string | null;
  dueDate?: string | null;
}

export async function listTasksApi(params: ListTasksParams): Promise<PaginatedTasksResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.projectId) qs.set('projectId', params.projectId);
  if (params.unassignedOnly) {
    qs.set('unassignedOnly', 'true');
  } else if (params.assigneeId) {
    qs.set('assigneeId', params.assigneeId);
  }
  if (params.status) qs.set('status', params.status);
  if (params.priority) qs.set('priority', params.priority);
  if (params.dueFilter) qs.set('dueFilter', params.dueFilter);
  if (params.includeArchived) qs.set('includeArchived', 'true');
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  return apiRequest(`/tasks${query ? `?${query}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getTaskApi(
  id: string,
): Promise<{ task: TaskRecord; activity: TaskActivityItem[] }> {
  return apiRequest(`/tasks/${id}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function createTaskApi(payload: SaveTaskPayload): Promise<{ task: TaskRecord }> {
  return apiRequest('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTaskApi(
  id: string,
  payload: Partial<SaveTaskPayload>,
): Promise<{ task: TaskRecord }> {
  return apiRequest(`/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveTaskApi(id: string): Promise<{ task: TaskRecord }> {
  return apiRequest(`/tasks/${id}/archive`, {
    method: 'POST',
  });
}

export async function restoreTaskApi(id: string): Promise<{ task: TaskRecord }> {
  return apiRequest(`/tasks/${id}/restore`, {
    method: 'POST',
  });
}
