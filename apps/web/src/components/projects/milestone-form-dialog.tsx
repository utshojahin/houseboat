'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Dialog, FormField, Input, Select, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  MILESTONE_STATUS_OPTIONS,
  toDateInputValue,
  type ApiMilestoneStatus,
} from '@/lib/enum-labels';
import type { MilestoneRecord, SaveMilestonePayload } from '@/lib/projects-api';

interface MilestoneFormDialogProps {
  open: boolean;
  onClose: () => void;
  initialMilestone?: MilestoneRecord | null;
  onSubmit: (payload: SaveMilestonePayload) => Promise<void>;
}

export function MilestoneFormDialog({
  open,
  onClose,
  initialMilestone,
  onSubmit,
}: MilestoneFormDialogProps) {
  const isEditing = Boolean(initialMilestone?.id);

  const [title, setTitle] = useState(initialMilestone?.title ?? '');
  const [status, setStatus] = useState<ApiMilestoneStatus>(
    initialMilestone?.status ?? 'PLANNED',
  );
  const [dueDate, setDueDate] = useState(toDateInputValue(initialMilestone?.dueDate));
  const [sortOrder, setSortOrder] = useState(
    initialMilestone ? String(initialMilestone.sortOrder) : '1',
  );
  const [description, setDescription] = useState(initialMilestone?.description ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Milestone title must be at least 2 characters.');
      return;
    }

    const parsedOrder = Number(sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
      setError('Order must be a non-negative whole number.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        status,
        sortOrder: parsedOrder,
        dueDate: dueDate
          ? new Date(`${dueDate}T18:00:00.000Z`).toISOString()
          : isEditing
            ? null
            : undefined,
        description: description.trim() ? description.trim() : isEditing ? null : undefined,
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to save milestone. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="md"
      title={isEditing ? 'Edit Milestone' : 'Add Production Milestone'}
      description="Track key delivery gates and schedule checkpoints for this production."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="milestone-form"
            variant="primary"
            size="sm"
            loading={submitting}
          >
            {isEditing ? 'Save Milestone' : 'Add Milestone'}
          </Button>
        </>
      }
    >
      <form id="milestone-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <FormField label="Milestone Title" htmlFor="ms-title" required>
          <Input
            id="ms-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Picture Lock & Sound Mix"
            disabled={submitting}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Status" htmlFor="ms-status">
            <Select
              id="ms-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ApiMilestoneStatus)}
              disabled={submitting}
            >
              {MILESTONE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Due Date" htmlFor="ms-due">
            <Input
              id="ms-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField label="Order" htmlFor="ms-order">
            <Input
              id="ms-order"
              type="number"
              min={0}
              max={1000}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        </div>

        <FormField label="Notes" htmlFor="ms-desc">
          <Textarea
            id="ms-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance requirements or handoff notes..."
            disabled={submitting}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
