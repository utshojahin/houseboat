import type { BadgeTone } from '@/components/ui';

export type ApiProjectStatus =
  | 'PRE_PRODUCTION'
  | 'IN_PRODUCTION'
  | 'POST_PRODUCTION'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'ARCHIVED';

export type ApiPriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ApiMilestoneStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';

export type ApiTaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE' | 'BLOCKED';

export const PROJECT_STATUS_META: Record<ApiProjectStatus, { label: string; tone: BadgeTone }> = {
  PRE_PRODUCTION: { label: 'Pre-Production', tone: 'neutral' },
  IN_PRODUCTION: { label: 'In Production', tone: 'info' },
  POST_PRODUCTION: { label: 'Post-Production', tone: 'warning' },
  ON_HOLD: { label: 'On Hold', tone: 'danger' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  ARCHIVED: { label: 'Archived', tone: 'neutral' },
};

export const PRIORITY_META: Record<ApiPriorityLevel, { label: string; tone: BadgeTone }> = {
  LOW: { label: 'Low', tone: 'neutral' },
  MEDIUM: { label: 'Medium', tone: 'warning' },
  HIGH: { label: 'High', tone: 'danger' },
  URGENT: { label: 'Urgent', tone: 'danger' },
};

export const MILESTONE_STATUS_META: Record<
  ApiMilestoneStatus,
  { label: string; tone: BadgeTone }
> = {
  PLANNED: { label: 'Planned', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
};

export const TASK_STATUS_META: Record<ApiTaskStatus, { label: string; tone: BadgeTone }> = {
  TODO: { label: 'To Do', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  IN_REVIEW: { label: 'In Review', tone: 'warning' },
  DONE: { label: 'Done', tone: 'success' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
};

export const PROJECT_STATUS_OPTIONS = Object.entries(PROJECT_STATUS_META).map(([value, meta]) => ({
  value: value as ApiProjectStatus,
  label: meta.label,
}));

export const PRIORITY_OPTIONS = Object.entries(PRIORITY_META).map(([value, meta]) => ({
  value: value as ApiPriorityLevel,
  label: meta.label,
}));

export const MILESTONE_STATUS_OPTIONS = Object.entries(MILESTONE_STATUS_META).map(
  ([value, meta]) => ({
    value: value as ApiMilestoneStatus,
    label: meta.label,
  }),
);

export const TASK_STATUS_OPTIONS = Object.entries(TASK_STATUS_META).map(([value, meta]) => ({
  value: value as ApiTaskStatus,
  label: meta.label,
}));

export type ApiTaskDueFilter = 'OVERDUE' | 'TODAY' | 'NEXT_7_DAYS' | 'NO_DUE_DATE';

export const TASK_DUE_FILTER_OPTIONS: Array<{ value: ApiTaskDueFilter; label: string }> = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'TODAY', label: 'Due today' },
  { value: 'NEXT_7_DAYS', label: 'Due within 7 days' },
  { value: 'NO_DUE_DATE', label: 'No due date' },
];

export type ApiAIReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUPERSEDED';

export const AI_REVIEW_STATUS_META: Record<
  ApiAIReviewStatus,
  { label: string; tone: BadgeTone }
> = {
  PENDING: { label: 'Pending review', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  SUPERSEDED: { label: 'Superseded', tone: 'neutral' },
};

export function formatShortDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function toDateInputValue(isoString: string | null | undefined): string {
  if (!isoString) return '';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}
