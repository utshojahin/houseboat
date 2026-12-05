'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { AIReviewStatusBadge } from '@/components/operations/status-badges';
import { SuggestionReviewDialog } from '@/components/suggestions/suggestion-review-dialog';
import {
  AccessDeniedState,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  AI_REVIEW_STATUS_META,
  PRIORITY_META,
  formatShortDate,
  type ApiAIReviewStatus,
} from '@/lib/enum-labels';
import { getProjectOwnersApi, type OwnerOption } from '@/lib/projects-api';
import {
  getSuggestionApi,
  listSuggestionsApi,
  type SuggestionRecord,
} from '@/lib/suggestions-api';

type StatusFilter = '' | ApiAIReviewStatus;

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'PENDING', label: 'Pending review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUPERSEDED', label: 'Superseded' },
  { value: '', label: 'All statuses' },
];

export default function AIBriefsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const canReview = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING');
  const [suggestions, setSuggestions] = useState<SuggestionRecord[]>([]);
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<SuggestionRecord | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listSuggestionsApi({ status: statusFilter });
      setSuggestions(response.items);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load AI suggestions. Check that the API server is running.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchSuggestions();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchSuggestions]);

  useEffect(() => {
    if (!canReview) return;
    void getProjectOwnersApi()
      .then((res) => setOwners(res.items))
      .catch(() => setOwners([]));
  }, [canReview]);

  async function openSuggestion(id: string) {
    setOpeningId(id);
    try {
      const { suggestion } = await getSuggestionApi(id);
      setActive(suggestion);
    } catch (err) {
      pushToast({
        title: 'Could not open suggestion',
        description: err instanceof ApiError ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setOpeningId(null);
    }
  }

  function handleResolved(kind: 'approved' | 'rejected') {
    pushToast({
      title: kind === 'approved' ? 'Production created' : 'Suggestion rejected',
      description:
        kind === 'approved'
          ? 'The proposal was approved and its milestones and tasks were created.'
          : 'The proposal was rejected and recorded in the audit trail.',
      tone: kind === 'approved' ? 'success' : 'info',
    });
    void fetchSuggestions();
  }

  if (!canReview) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Brief Review"
          description="Structured brief proposals queued for producer verification before any project or task records are created."
        />
        <AccessDeniedState
          title="Reviewer access required"
          description="Reviewing and approving AI-generated briefs is restricted to Administrators and Managers/Producers."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Brief Review"
        description="Verify AI-generated brief proposals before any project, milestone, or task records are created."
        actions={
          <div className="w-full sm:w-52">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter suggestions by review status"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]/45">
        <CardContent className="flex items-start gap-3 p-5">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Human-in-the-loop boundary
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              Nothing is created automatically. Approving a suggestion records your identity, then
              creates exactly one production with its milestones and tasks. Duplicate approvals are
              blocked at the database level.
            </p>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 gap-4">
          {[0, 1, 2].map((key) => (
            <Card key={key}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load AI suggestions"
          description={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void fetchSuggestions()}
            >
              Retry
            </Button>
          }
        />
      ) : suggestions.length === 0 ? (
        <EmptyState
          title={
            statusFilter === 'PENDING'
              ? 'No pending suggestions'
              : 'No suggestions in this view'
          }
          description={
            statusFilter === 'PENDING'
              ? 'New client briefs submitted to the automation pipeline will appear here for review.'
              : 'No AI suggestions match the selected review status.'
          }
          action={
            statusFilter === 'PENDING' ? undefined : (
              <Button variant="secondary" size="sm" onClick={() => setStatusFilter('PENDING')}>
                Show pending
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {suggestions.map((suggestion) => {
            const proposal = suggestion.proposedProject;
            const priorityMeta = PRIORITY_META[proposal.priority];
            const milestoneCount = suggestion.proposedTasks.milestones.length;
            const taskCount = suggestion.proposedTasks.tasks.length;
            const isPending = suggestion.reviewStatus === 'PENDING';

            return (
              <Card key={suggestion.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                        {proposal.title}
                      </h2>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          {suggestion.aiJob.sourceName}
                        </span>
                        <span>
                          Submitted by {suggestion.aiJob.submittedBy?.name ?? 'Unknown'}
                        </span>
                        <span className="tabular-nums">
                          {formatShortDate(suggestion.aiJob.createdAt)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
                      <Badge tone="neutral">
                        {milestoneCount} milestones · {taskCount} tasks
                      </Badge>
                      <AIReviewStatusBadge status={suggestion.reviewStatus} />
                    </div>
                  </div>

                  {proposal.summary ? (
                    <p className="line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {proposal.summary}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <span className="text-xs text-[var(--ink-muted)]">
                      {isPending
                        ? 'Awaiting producer decision'
                        : `${AI_REVIEW_STATUS_META[suggestion.reviewStatus].label}${
                            suggestion.reviewedBy ? ` by ${suggestion.reviewedBy.name}` : ''
                          }`}
                    </span>
                    <div className="flex items-center gap-2">
                      {suggestion.approvedProject ? (
                        <Link
                          href={`/projects/${suggestion.approvedProject.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]"
                        >
                          Open production
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : null}
                      <Button
                        variant={isPending ? 'primary' : 'secondary'}
                        size="sm"
                        loading={openingId === suggestion.id}
                        onClick={() => void openSuggestion(suggestion.id)}
                      >
                        {isPending ? 'Review' : 'View details'}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {active ? (
        <SuggestionReviewDialog
          key={active.id}
          suggestion={active}
          open
          onClose={() => setActive(null)}
          owners={owners}
          defaultOwnerId={user?.id ?? owners[0]?.id ?? ''}
          onResolved={handleResolved}
        />
      ) : null}
    </div>
  );
}
