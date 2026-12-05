import { apiRequest } from './api-client';
import type { ApiAIReviewStatus, ApiPriorityLevel, ApiProjectStatus } from './enum-labels';

export interface SuggestionUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface SuggestionProjectSummary {
  id: string;
  code: string | null;
  title: string;
  status: ApiProjectStatus;
}

export interface SuggestionAiJob {
  id: string;
  submittedById: string;
  sourceName: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  submittedBy: SuggestionUserSummary | null;
}

export interface ProposedProject {
  title: string;
  summary: string;
  priority: ApiPriorityLevel;
  clientRequirements: string[];
  objectives: string[];
  deliverables: string[];
  assumptions: string[];
  risks: string[];
  sourceName: string | null;
}

export interface ProposedMilestone {
  title: string;
  description?: string;
  dueDate?: string;
}

export interface ProposedTask {
  title: string;
  description?: string;
  priority?: ApiPriorityLevel;
}

export interface ProposedTasks {
  milestones: ProposedMilestone[];
  tasks: ProposedTask[];
}

export interface SuggestionRecord {
  id: string;
  aiJobId: string;
  proposedProject: ProposedProject;
  proposedTasks: ProposedTasks;
  reviewStatus: ApiAIReviewStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  approvedProjectId: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
  aiJob: SuggestionAiJob;
  reviewedBy: SuggestionUserSummary | null;
  approvedProject?: SuggestionProjectSummary | null;
}

export interface ApproveSuggestionPayload {
  notes?: string;
  projectTitle?: string;
  projectDescription?: string;
  priority?: ApiPriorityLevel;
  ownerId?: string;
  startDate?: string;
  dueDate?: string;
  milestones?: Array<{ title: string; description?: string; dueDate?: string }>;
  tasks?: Array<{
    title: string;
    description?: string;
    priority?: ApiPriorityLevel;
    dueDate?: string;
    assigneeId?: string;
  }>;
}

export async function listSuggestionsApi(params: {
  status?: ApiAIReviewStatus | '';
}): Promise<{ items: SuggestionRecord[] }> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  const query = qs.toString();
  return apiRequest(`/suggestions${query ? `?${query}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getSuggestionApi(id: string): Promise<{ suggestion: SuggestionRecord }> {
  return apiRequest(`/suggestions/${id}`, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function approveSuggestionApi(
  id: string,
  payload: ApproveSuggestionPayload,
): Promise<{ suggestion: SuggestionRecord }> {
  return apiRequest(`/suggestions/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function rejectSuggestionApi(
  id: string,
  payload: { notes?: string },
): Promise<{ suggestion: SuggestionRecord }> {
  return apiRequest(`/suggestions/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Mirrors the API's structured description builder so the reviewer can see and
 * edit exactly the text that will be attached when they leave it untouched.
 */
export function buildProposalDescription(project: ProposedProject): string {
  const sections: string[] = [];
  if (project.summary) sections.push(project.summary);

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

  if (project.sourceName) sections.push(`Source brief: ${project.sourceName}`);

  return sections.join('\n\n').slice(0, 4000);
}
