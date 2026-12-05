'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardList,
  ExternalLink,
  FileText,
  ListChecks,
  Package,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { AIReviewStatusBadge } from '@/components/operations/status-badges';
import {
  Badge,
  Button,
  Dialog,
  FormField,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  AI_REVIEW_STATUS_META,
  PRIORITY_META,
  PRIORITY_OPTIONS,
  formatShortDate,
  toDateInputValue,
  type ApiPriorityLevel,
} from '@/lib/enum-labels';
import type { OwnerOption } from '@/lib/projects-api';
import {
  approveSuggestionApi,
  buildProposalDescription,
  rejectSuggestionApi,
  type SuggestionRecord,
} from '@/lib/suggestions-api';

interface SuggestionReviewDialogProps {
  suggestion: SuggestionRecord;
  open: boolean;
  onClose: () => void;
  owners: OwnerOption[];
  defaultOwnerId: string;
  onResolved: (kind: 'approved' | 'rejected') => void;
}

interface MilestoneDraft {
  title: string;
  dueDate: string;
}

interface TaskDraft {
  title: string;
  priority: ApiPriorityLevel;
}

function ProposalList({ heading, items }: { heading: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        {heading}
      </p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li
            key={`${heading}-${item}`}
            className="flex gap-2 text-xs leading-relaxed text-[var(--ink-secondary)]"
          >
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SuggestionReviewDialog({
  suggestion,
  open,
  onClose,
  owners,
  defaultOwnerId,
  onResolved,
}: SuggestionReviewDialogProps) {
  const isPending = suggestion.reviewStatus === 'PENDING';
  const proposal = suggestion.proposedProject;

  const [mode, setMode] = useState<'review' | 'reject'>('review');
  const [title, setTitle] = useState(proposal.title);
  const [description, setDescription] = useState(buildProposalDescription(proposal));
  const [priority, setPriority] = useState<ApiPriorityLevel>(proposal.priority);
  const [ownerId, setOwnerId] = useState(suggestion.aiJob.submittedById || defaultOwnerId);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const [milestones, setMilestones] = useState<MilestoneDraft[]>(
    suggestion.proposedTasks.milestones.map((milestone) => ({
      title: milestone.title,
      dueDate: toDateInputValue(milestone.dueDate),
    })),
  );
  const [tasks, setTasks] = useState<TaskDraft[]>(
    suggestion.proposedTasks.tasks.map((task) => ({
      title: task.title,
      priority: task.priority ?? 'MEDIUM',
    })),
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const warnings = [...proposal.assumptions, ...proposal.risks];

  async function handleApprove() {
    setError(null);

    if (title.trim().length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await approveSuggestionApi(suggestion.id, {
        notes: notes.trim() || undefined,
        projectTitle: title.trim(),
        projectDescription: description.trim() || undefined,
        priority,
        ownerId: ownerId || undefined,
        startDate: startDate ? new Date(`${startDate}T09:00:00.000Z`).toISOString() : undefined,
        dueDate: dueDate ? new Date(`${dueDate}T18:00:00.000Z`).toISOString() : undefined,
        milestones: milestones
          .filter((milestone) => milestone.title.trim().length >= 2)
          .map((milestone) => ({
            title: milestone.title.trim(),
            dueDate: milestone.dueDate
              ? new Date(`${milestone.dueDate}T18:00:00.000Z`).toISOString()
              : undefined,
          })),
        tasks: tasks
          .filter((task) => task.title.trim().length >= 2)
          .map((task) => ({
            title: task.title.trim(),
            priority: task.priority,
          })),
      });
      onResolved('approved');
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to approve this suggestion. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReject() {
    setError(null);
    setSubmitting(true);
    try {
      await rejectSuggestionApi(suggestion.id, { notes: notes.trim() || undefined });
      onResolved('rejected');
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reject this suggestion. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const footer =
    mode === 'reject' ? (
      <>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setError(null);
            setMode('review');
          }}
          disabled={submitting}
        >
          Back
        </Button>
        <Button variant="danger" size="sm" loading={submitting} onClick={() => void handleReject()}>
          Confirm rejection
        </Button>
      </>
    ) : isPending ? (
      <>
        <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="secondary"
          size="sm"
          iconLeft={<X className="h-3.5 w-3.5" />}
          onClick={() => {
            setError(null);
            setMode('reject');
          }}
          disabled={submitting}
        >
          Reject
        </Button>
        <Button
          variant="primary"
          size="sm"
          iconLeft={<Check className="h-3.5 w-3.5" />}
          loading={submitting}
          onClick={() => void handleApprove()}
        >
          Approve &amp; create records
        </Button>
      </>
    ) : (
      <Button variant="secondary" size="sm" onClick={onClose}>
        Close
      </Button>
    );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={proposal.title}
      description={`Source: ${suggestion.aiJob.sourceName}`}
      footer={footer}
    >
      <div className="-mr-1 max-h-[62vh] space-y-5 overflow-y-auto pr-1">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Provenance + status */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              {suggestion.aiJob.sourceName}
            </span>
            <span>Submitted by {suggestion.aiJob.submittedBy?.name ?? 'Unknown'}</span>
            <span className="tabular-nums">{formatShortDate(suggestion.aiJob.createdAt)}</span>
          </div>
          <AIReviewStatusBadge status={suggestion.reviewStatus} />
        </div>

        {!isPending ? (
          <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 text-xs text-[var(--ink-secondary)]">
            <p className="font-medium text-[var(--ink-primary)]">
              {AI_REVIEW_STATUS_META[suggestion.reviewStatus].label}
              {suggestion.reviewedBy ? ` by ${suggestion.reviewedBy.name}` : ''}
              {suggestion.reviewedAt ? ` · ${formatShortDate(suggestion.reviewedAt)}` : ''}
            </p>
            {suggestion.reviewNotes ? (
              <p className="mt-1 leading-relaxed">Notes: {suggestion.reviewNotes}</p>
            ) : null}
            {suggestion.approvedProject ? (
              <Link
                href={`/projects/${suggestion.approvedProject.id}`}
                className="mt-2 inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]"
              >
                Open created production
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}

        {mode === 'reject' ? (
          <FormField
            label="Rejection reason"
            htmlFor="sr-reason"
            hint="Shared with the reviewer audit trail. Optional."
          >
            <Textarea
              id="sr-reason"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Explain why this proposal is not being approved..."
              disabled={submitting}
            />
          </FormField>
        ) : (
          <>
            {/* AI summary + warnings */}
            {proposal.summary ? (
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                {proposal.summary}
              </p>
            ) : null}

            {warnings.length > 0 ? (
              <div className="rounded-[8px] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/45 px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--status-warning-text)]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Assumptions &amp; risks flagged by AI
                </p>
                <ul className="mt-1.5 space-y-1">
                  {warnings.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2 text-xs leading-relaxed text-[var(--ink-secondary)]"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--status-warning-text)]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <ProposalList heading="Client requirements" items={proposal.clientRequirements} />
              <ProposalList heading="Objectives" items={proposal.objectives} />
              <ProposalList heading="Deliverables" items={proposal.deliverables} />
            </div>

            {/* Editable project fields */}
            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Project record
              </p>
              <FormField label="Production title" htmlFor="sr-title" required>
                <Input
                  id="sr-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting || !isPending}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Priority" htmlFor="sr-priority">
                  <Select
                    id="sr-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ApiPriorityLevel)}
                    disabled={submitting || !isPending}
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Owner" htmlFor="sr-owner">
                  <Select
                    id="sr-owner"
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    disabled={submitting || !isPending}
                  >
                    {owners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Start" htmlFor="sr-start">
                    <Input
                      id="sr-start"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      disabled={submitting || !isPending}
                    />
                  </FormField>
                  <FormField label="Due" htmlFor="sr-due">
                    <Input
                      id="sr-due"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      disabled={submitting || !isPending}
                    />
                  </FormField>
                </div>
              </div>

              <FormField
                label="Production description"
                htmlFor="sr-desc"
                hint="Prefilled from the AI proposal. Clear the field to fall back to the structured summary."
              >
                <Textarea
                  id="sr-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting || !isPending}
                  className="min-h-[140px]"
                />
              </FormField>
            </div>

            {/* Milestones */}
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  Proposed milestones ({milestones.length})
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setMilestones((prev) => [...prev, { title: '', dueDate: '' }])}
                  disabled={submitting || !isPending}
                >
                  Add
                </Button>
              </div>
              {milestones.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No milestones proposed.</p>
              ) : (
                milestones.map((milestone, index) => (
                  <div key={`ms-${index}`} className="flex items-start gap-2">
                    <Input
                      value={milestone.title}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, title: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Milestone title"
                      disabled={submitting || !isPending}
                    />
                    <Input
                      type="date"
                      value={milestone.dueDate}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, dueDate: e.target.value } : item,
                          ),
                        )
                      }
                      className="w-40"
                      disabled={submitting || !isPending}
                      aria-label="Milestone due date"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Remove milestone"
                      onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== index))}
                      disabled={submitting || !isPending}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            {/* Tasks */}
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                  Proposed tasks ({tasks.length})
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setTasks((prev) => [...prev, { title: '', priority: 'MEDIUM' }])}
                  disabled={submitting || !isPending}
                >
                  Add
                </Button>
              </div>
              {tasks.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No tasks proposed.</p>
              ) : (
                tasks.map((task, index) => (
                  <div key={`task-${index}`} className="flex items-start gap-2">
                    <Input
                      value={task.title}
                      onChange={(e) =>
                        setTasks((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, title: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Task title"
                      disabled={submitting || !isPending}
                    />
                    <Select
                      value={task.priority}
                      onChange={(e) =>
                        setTasks((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, priority: e.target.value as ApiPriorityLevel }
                              : item,
                          ),
                        )
                      }
                      className="w-32"
                      disabled={submitting || !isPending}
                      aria-label="Task priority"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Remove task"
                      onClick={() => setTasks((prev) => prev.filter((_, i) => i !== index))}
                      disabled={submitting || !isPending}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            {isPending ? (
              <FormField
                label="Reviewer notes"
                htmlFor="sr-notes"
                hint="Recorded in the approval audit trail. Optional."
              >
                <Textarea
                  id="sr-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any adjustments or context for this approval..."
                  disabled={submitting}
                />
              </FormField>
            ) : null}
          </>
        )}

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1">
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            {milestones.length} milestones · {tasks.length} tasks
          </span>
          <Badge tone={PRIORITY_META[proposal.priority].tone}>
            AI priority: {PRIORITY_META[proposal.priority].label}
          </Badge>
          <span className="inline-flex items-center gap-1">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            {proposal.deliverables.length} deliverables
          </span>
        </div>
      </div>
    </Dialog>
  );
}
