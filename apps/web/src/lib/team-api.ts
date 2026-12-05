import { apiRequest } from './api-client';
import type { Role } from './roles';

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  jobTitle: string | null;
  department: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  ownedProjectsCount: number;
  assignedTasksCount: number;
}

export interface PaginatedTeamResponse {
  items: TeamMemberRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ListTeamParams {
  search?: string;
  role?: Role | '';
  isActive?: '' | 'true' | 'false';
  page?: number;
  limit?: number;
}

export interface CreateTeamMemberPayload {
  name: string;
  email: string;
  password: string;
  role: Role;
  jobTitle?: string;
  department?: string;
  isActive: boolean;
}

export interface UpdateTeamMemberPayload {
  name?: string;
  jobTitle?: string | null;
  department?: string | null;
  role?: Role;
  isActive?: boolean;
}

export async function listTeamApi(params: ListTeamParams): Promise<PaginatedTeamResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.role) qs.set('role', params.role);
  if (params.isActive === 'true' || params.isActive === 'false') {
    qs.set('isActive', params.isActive);
  }
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  return apiRequest(`/team${query ? `?${query}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getMyProfileApi(): Promise<{ member: TeamMemberRecord }> {
  return apiRequest('/team/me', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function updateMyProfileApi(payload: {
  name?: string;
  jobTitle?: string | null;
  department?: string | null;
}): Promise<{ member: TeamMemberRecord }> {
  return apiRequest('/team/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createTeamMemberApi(
  payload: CreateTeamMemberPayload,
): Promise<{ member: TeamMemberRecord }> {
  return apiRequest('/team', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTeamMemberApi(
  id: string,
  payload: UpdateTeamMemberPayload,
): Promise<{ member: TeamMemberRecord }> {
  return apiRequest(`/team/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
