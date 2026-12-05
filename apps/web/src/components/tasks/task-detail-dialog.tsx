'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive, ArchiveRestore, Clock, Edit3 } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  ErrorState,
  Select,
  Skeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  formatShortDate,
  PRIORITY_META,
  TASK_STATUS_META,
  TASK_STATUS_OPTIONS,
  type ApiTaskStatus,
} from '@/lib/enum-labels';
import {
  archiveTaskApi,
  getTaskApi,
  restoreTaskApi,
  updateTaskApi,
  type TaskActivityItem,
  type TaskRecord,
} from '@/lib/tasks-api';

interface TaskDetailDialogProps {
  taskId: string | null;
  currentUserId: string;
  canManageTasks: boolean;
  onClose: () => void;
  onEditRequested: (task: TaskRecord) => void;
  onMutated: () => Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  TASK_CREATED: 'Created task',
  TASK_STATUS_CHANGED: 'Updated status',
  TASK_ASSIGNED: 'Updated assignment',
  TASK_UPDATED: 'Updated details',
  TASK_ARCHIVED: 'Archived task',
  TASK_RESTORED: 'Restored task',
};

export function TaskDetailDialog({
  taskId,
  currentUserId,
  canManageTasks,
  onClose,
  onEditRequested,
  onMutated,
}: TaskDetailDialogProps) {
  const { pushToast } = useToast();
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [activity, setActivity] = useState<TaskActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!taskId) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getTaskApi(taskId);
        if (active) {
          setTask(res.task);
          setActivity(res.activity);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load task details.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [taskId]);

  if (!taskId) return null;

  const canChangeStatus = Boolean(
    task && (canManageTasks || task.assigneeId === currentUserId),
  );

  async function handleStatusChange(nextStatus: ApiTaskStatus) {
    if (!task) return;
    setSaving(true);
    try {
      await updateTaskApi(task.id, { status: nextStatus });
      const refreshed = await getTaskApi(task.id);
      setTask(refreshed.task);
      setActivity(refreshed.activity);
      pushToast({
        title: 'Status updated',
        description: `Task moved to ${TASK_STATUS_META[nextStatus].label}.`,
        tone: 'success',
      });
      await onMutated();
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to update status.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle() {
    if (!task) return;
    setSaving(true);
    try {
      if (task.archivedAt) {
        await restoreTaskApi(task.id);
        pushToast({ title: 'Task restored', tone: 'success' });
      } else {
        await archiveTaskApi(task.id);
        pushToast({ title: 'Task archived', tone: 'info' });
      }
      await onMutated();
      onClose();
    } catch (err) {
      pushToast({
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Unable to update archive status.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={Boolean(taskId)}
      onClose={onClose}
      size="lg"
      title={task?.title ?? 'Task Detail'}
      description={
        task
          ? `${task.project.code ? `${task.project.code} · ` : ''}${task.project.title}`
          : 'Loading task record...'
      }
      footer={
        task ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {canManageTasks ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      onClose();
                      onEditRequested(task);
                    }}
                    disabled={saving}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={
                      task.archivedAt ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => void handleArchiveToggle()}
                    loading={saving}
                  >
                    {task.archivedAt ? 'Restore' : 'Archive'}
                  </Button>
                </>
              ) : null}
            </div>
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : undefined
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error || !task ? (
        <ErrorState
          title="Could not load task"
          description={error ?? 'Task record was not found.'}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TASK_STATUS_META[task.status].tone} dot>
              {TASK_STATUS_META[task.status].label}
            </Badge>
            <Badge tone={PRIORITY_META[task.priority].tone}>
              {PRIORITY_META[task.priority].label} priority
            </Badge>
            {task.isOverdue ? (
              <Badge tone="danger" dot>
                Overdue
              </Badge>
            ) : null}
            {task.archivedAt ? <Badge tone="neutral">Archived</Badge> : null}
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-4 sm:grid-cols-3 text-xs">
            <div>
              <p className="text-[var(--ink-muted)]">Production</p>
              <Link
                href={`/projects/${task.projectId}`}
                onClick={onClose}
                className="mt-0.5 inline-block font-medium text-[var(--accent-primary)] hover:underline"
              >
                {task.project.title}
              </Link>
            </div>
            <div>
              <p className="text-[var(--ink-muted)]">Assignee</p>
              <p className="mt-0.5 font-medium text-[var(--ink-primary)]">
                {task.assignee?.name ?? 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-[var(--ink-muted)]">Due Date</p>
              <p className="mt-0.5 font-medium text-[var(--ink-primary)] tabular-nums">
                {formatShortDate(task.dueDate)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Description
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {task.description || 'No description provided.'}
            </p>
          </div>

          {canChangeStatus ? (
            <div className="flex flex-col gap-2 rounded-[10px] border border-[var(--border-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--ink-primary)]">Update Status</p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Changes are recorded in the activity log below.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Select
                  value={task.status}
                  onChange={(e) => void handleStatusChange(e.target.value as ApiTaskStatus)}
                  disabled={saving}
                  aria-label="Task status"
                >
                  {TASK_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ) : null}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Activity History
            </h3>
            {activity.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--ink-muted)]">No recorded changes yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {activity.map((entry) => {
                  const meta = entry.metadata ?? {};
                  const statusNote =
                    typeof meta.fromStatus === 'string' && typeof meta.toStatus === 'string'
                      ? ` (${meta.fromStatus} → ${meta.toStatus})`
                      : '';
                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <span className="text-[var(--ink-primary)]">
                        <strong>{entry.actor?.name ?? 'System'}</strong> ·{' '}
                        {ACTION_LABELS[entry.action] ?? entry.action}
                        <span className="text-[var(--ink-muted)]">{statusNote}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatShortDate(entry.createdAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
