import { Badge } from '@/components/ui';
import type { BadgeTone } from '@/components/ui';
import type { ApiAIReviewStatus } from '@/lib/enum-labels';
import { AI_REVIEW_STATUS_META } from '@/lib/enum-labels';
import type {
  PriorityLevel,
  ProjectStage,
  SyntheticBriefItem,
  TaskStatus,
  TeamRole,
} from '@/data/synthetic-operations';

const stageToneMap: Record<ProjectStage, BadgeTone> = {
  'Pre-Production': 'neutral',
  'In Production': 'info',
  'Post-Production': 'warning',
  'On Hold': 'danger',
};

const priorityToneMap: Record<PriorityLevel, BadgeTone> = {
  High: 'danger',
  Medium: 'warning',
  Low: 'neutral',
};

const taskStatusToneMap: Record<TaskStatus, BadgeTone> = {
  'To Do': 'neutral',
  'In Progress': 'info',
  'In Review': 'warning',
  Overdue: 'danger',
  Done: 'success',
};

const roleToneMap: Record<TeamRole, BadgeTone> = {
  Admin: 'info',
  Producer: 'success',
  'Team Member': 'neutral',
};

const briefToneMap: Record<SyntheticBriefItem['reviewStatus'], BadgeTone> = {
  'Pending Review': 'warning',
  Approved: 'success',
  'Needs Revision': 'danger',
};

export function ProjectStageBadge({ stage }: { stage: ProjectStage }) {
  return (
    <Badge tone={stageToneMap[stage]} dot>
      {stage}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  return <Badge tone={priorityToneMap[priority]}>{priority}</Badge>;
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <Badge tone={taskStatusToneMap[status]} dot>
      {status}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: TeamRole }) {
  return <Badge tone={roleToneMap[role]}>{role}</Badge>;
}

export function BriefStatusBadge({ status }: { status: SyntheticBriefItem['reviewStatus'] }) {
  return (
    <Badge tone={briefToneMap[status]} dot>
      {status}
    </Badge>
  );
}

export function AIReviewStatusBadge({ status }: { status: ApiAIReviewStatus }) {
  const meta = AI_REVIEW_STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}
