'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Dialog, FormField, Input, Select, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  PRIORITY_OPTIONS,
  TASK_STATUS_OPTIONS,
  toDateInputValue,
  type ApiPriorityLevel,
  type ApiTaskStatus,
} from '@/lib/enum-labels';
import type { OwnerOption, ProjectSummary } from '@/lib/projects-api';
import type { SaveTaskPayload, TaskRecord } from '@/lib/tasks-api';

interface TaskFormDialogProps {
  open: boolean;
  onClose: () => void;
  projects: Array<Pick<ProjectSummary, 'id' | 'code' | 'title'>>;
  assignees: OwnerOption[];
  lockedProjectId?: string;
  initialTask?: TaskRecord | null;
  onSubmit: (payload: SaveTaskPayload) => Promise<void>;
}

export function TaskFormDialog({
  open,
  onClose,
  projects,
  assignees,
  lockedProjectId,
  initialTask,
  onSubmit,
}: TaskFormDialogProps) {
  const isEditing = Boolean(initialTask?.id);

  const [projectId, setProjectId] = useState(
    initialTask?.projectId ?? lockedProjectId ?? projects[0]?.id ?? '',
  );
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [assigneeId, setAssigneeId] = useState(initialTask?.assigneeId ?? '');
  const [status, setStatus] = useState<ApiTaskStatus>(initialTask?.status ?? 'TODO');
  const [priority, setPriority] = useState<ApiPriorityLevel>(
    initialTask?.priority ?? 'MEDIUM',
  );
  const [dueDate, setDueDate] = useState(toDateInputValue(initialTask?.dueDate));
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!projectId) {
      setError('Please select a production project.');
      return;
    }

    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        projectId,
        title: title.trim(),
        description: description.trim() ? description.trim() : isEditing ? null : undefined,
        status,
        priority,
        assigneeId: assigneeId || (isEditing ? null : undefined),
        dueDate: dueDate
          ? new Date(`${dueDate}T17:00:00.000Z`).toISOString()
          : isEditing
            ? null
            : undefined,
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to save task. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit Task' : 'New Task'}
      description="Assign clear ownership, priority, and due date within a production."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" variant="primary" size="sm" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Production" htmlFor="tf-project" required>
            <Select
              id="tf-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={submitting || Boolean(lockedProjectId)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code ? `${p.code} — ${p.title}` : p.title}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Assignee" htmlFor="tf-assignee">
            <Select
              id="tf-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              disabled={submitting}
            >
              <option value="">Unassigned</option>
              {assignees.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Task Title" htmlFor="tf-title" required>
          <Input
            id="tf-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Export color-graded ProRes master for review"
            disabled={submitting}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Status" htmlFor="tf-status">
            <Select
              id="tf-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ApiTaskStatus)}
              disabled={submitting}
            >
              {TASK_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Priority" htmlFor="tf-priority">
            <Select
              id="tf-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ApiPriorityLevel)}
              disabled={submitting}
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Due Date" htmlFor="tf-due">
            <Input
              id="tf-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        </div>

        <FormField label="Description" htmlFor="tf-desc">
          <Textarea
            id="tf-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deliverable specifications, notes, or handoff requirements..."
            disabled={submitting}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
