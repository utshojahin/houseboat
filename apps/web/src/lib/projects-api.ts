import { apiRequest } from './api-client';
import type {
  ApiMilestoneStatus,
  ApiPriorityLevel,
  ApiProjectStatus,
  ApiTaskStatus,
} from './enum-labels';

export interface OwnerOption {
  id: string;
  name: string;
  email: string;
  role: string;
  jobTitle: string | null;
  department: string | null;
}

export interface MilestoneRecord {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: ApiMilestoneStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  status: ApiProjectStatus;
  priority: ApiPriorityLevel;
  ownerId: string;
  owner: OwnerOption;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  milestoneSummary: {
    total: number;
    completed: number;
  };
  tasksCount: number;
  documentsCount: number;
}

export interface ProjectTaskPreview {
  id: string;
  title: string;
  status: ApiTaskStatus;
  priority: ApiPriorityLevel;
  dueDate: string | null;
  assignee: { id: string; name: string } | null;
}

export interface ProjectDetail {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  status: ApiProjectStatus;
  priority: ApiPriorityLevel;
  ownerId: string;
  owner: OwnerOption;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  milestones: MilestoneRecord[];
  tasks: ProjectTaskPreview[];
  tasksCount: number;
  documentsCount: number;
}

export interface PaginatedProjectsResponse {
  items: ProjectSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ListProjectsParams {
  search?: string;
  status?: ApiProjectStatus | '';
  priority?: ApiPriorityLevel | '';
  ownerId?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
}

export interface SaveProjectPayload {
  code?: string | null;
  title: string;
  description?: string | null;
  status?: ApiProjectStatus;
  priority?: ApiPriorityLevel;
  ownerId?: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface SaveMilestonePayload {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status?: ApiMilestoneStatus;
  sortOrder?: number;
}

export async function listProjectsApi(
  params: ListProjectsParams,
): Promise<PaginatedProjectsResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.status) qs.set('status', params.status);
  if (params.priority) qs.set('priority', params.priority);
  if (params.ownerId) qs.set('ownerId', params.ownerId);
  if (params.includeArchived) qs.set('includeArchived', 'true');
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  return apiRequest(`/projects${query ? `?${query}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getProjectOwnersApi(): Promise<{ items: OwnerOption[] }> {
  return apiRequest('/projects/owners', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getProjectApi(id: string): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/projects/${id}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function createProjectApi(
  payload: SaveProjectPayload,
): Promise<{ project: ProjectDetail }> {
  return apiRequest('/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProjectApi(
  id: string,
  payload: Partial<SaveProjectPayload>,
): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/projects/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveProjectApi(id: string): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/projects/${id}/archive`, {
    method: 'POST',
  });
}

export async function restoreProjectApi(id: string): Promise<{ project: ProjectDetail }> {
  return apiRequest(`/projects/${id}/restore`, {
    method: 'POST',
  });
}

export async function createMilestoneApi(
  projectId: string,
  payload: SaveMilestonePayload,
): Promise<{ milestone: MilestoneRecord }> {
  return apiRequest(`/projects/${projectId}/milestones`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMilestoneApi(
  projectId: string,
  milestoneId: string,
  payload: Partial<SaveMilestonePayload>,
): Promise<{ milestone: MilestoneRecord }> {
  return apiRequest(`/projects/${projectId}/milestones/${milestoneId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteMilestoneApi(
  projectId: string,
  milestoneId: string,
): Promise<{ ok: boolean }> {
  return apiRequest(`/projects/${projectId}/milestones/${milestoneId}`, {
    method: 'DELETE',
  });
}
