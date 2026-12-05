'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Dialog, FormField, Input, Select, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  PRIORITY_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  toDateInputValue,
  type ApiPriorityLevel,
  type ApiProjectStatus,
} from '@/lib/enum-labels';
import type { OwnerOption, SaveProjectPayload } from '@/lib/projects-api';

export interface ProjectFormInitialValues {
  id?: string;
  code: string | null;
  title: string;
  description: string | null;
  status: ApiProjectStatus;
  priority: ApiPriorityLevel;
  ownerId: string;
  startDate: string | null;
  dueDate: string | null;
}

interface ProjectFormDialogProps {
  open: boolean;
  onClose: () => void;
  owners: OwnerOption[];
  defaultOwnerId: string;
  initialProject?: ProjectFormInitialValues | null;
  onSubmit: (payload: SaveProjectPayload) => Promise<void>;
}

export function ProjectFormDialog({
  open,
  onClose,
  owners,
  defaultOwnerId,
  initialProject,
  onSubmit,
}: ProjectFormDialogProps) {
  const isEditing = Boolean(initialProject?.id);

  const [title, setTitle] = useState(initialProject?.title ?? '');
  const [code, setCode] = useState(initialProject?.code ?? '');
  const [ownerId, setOwnerId] = useState(initialProject?.ownerId ?? defaultOwnerId);
  const [status, setStatus] = useState<ApiProjectStatus>(
    initialProject?.status ?? 'PRE_PRODUCTION',
  );
  const [priority, setPriority] = useState<ApiPriorityLevel>(
    initialProject?.priority ?? 'MEDIUM',
  );
  const [startDate, setStartDate] = useState(toDateInputValue(initialProject?.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(initialProject?.dueDate));
  const [description, setDescription] = useState(initialProject?.description ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }

    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date must be on or after the start date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: SaveProjectPayload = {
        title: title.trim(),
        code: code.trim() ? code.trim().toUpperCase() : isEditing ? null : undefined,
        description: description.trim() ? description.trim() : isEditing ? null : undefined,
        status,
        priority,
        ownerId: ownerId || undefined,
        startDate: startDate
          ? new Date(`${startDate}T09:00:00.000Z`).toISOString()
          : isEditing
            ? null
            : undefined,
        dueDate: dueDate
          ? new Date(`${dueDate}T18:00:00.000Z`).toISOString()
          : isEditing
            ? null
            : undefined,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to save project. Please try again.');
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
      title={isEditing ? 'Edit Production' : 'New Production'}
      description={
        isEditing
          ? 'Update ownership, stage, priority, and delivery window.'
          : 'Create a production record and assign an owner.'
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" variant="primary" size="sm" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Production'}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Production Title" htmlFor="pf-title" required className="sm:col-span-2">
            <Input
              id="pf-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Harbor Logistics Annual Film"
              disabled={submitting}
            />
          </FormField>

          <FormField label="Project Code" htmlFor="pf-code" hint="Optional unique ID (e.g. HB-220)">
            <Input
              id="pf-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="HB-220"
              disabled={submitting}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Owner" htmlFor="pf-owner" required>
            <Select
              id="pf-owner"
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              disabled={submitting}
            >
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Stage / Status" htmlFor="pf-status">
            <Select
              id="pf-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ApiProjectStatus)}
              disabled={submitting}
            >
              {PROJECT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Priority" htmlFor="pf-priority">
            <Select
              id="pf-priority"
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
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Start Date" htmlFor="pf-start">
            <Input
              id="pf-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField label="Due Date" htmlFor="pf-due">
            <Input
              id="pf-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        </div>

        <FormField label="Production Description" htmlFor="pf-desc">
          <Textarea
            id="pf-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scope, key deliverables, and unit notes..."
            disabled={submitting}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
