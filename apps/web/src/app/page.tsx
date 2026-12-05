'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  MetricCardSkeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { getDashboardApi, type DashboardOverviewResponse } from '@/lib/dashboard-api';
import {
  formatShortDate,
  PRIORITY_META,
  PROJECT_STATUS_META,
  TASK_STATUS_META,
} from '@/lib/enum-labels';

const ACTIVITY_LABELS: Record<string, string> = {
  PROJECT_CREATED: 'Created production',
  PROJECT_UPDATED: 'Updated production',
  PROJECT_ARCHIVED: 'Archived production',
  PROJECT_RESTORED: 'Restored production',
  MILESTONE_CREATED: 'Added milestone',
  MILESTONE_UPDATED: 'Updated milestone',
  MILESTONE_DELETED: 'Removed milestone',
  TASK_CREATED: 'Created task',
  TASK_STATUS_CHANGED: 'Changed task status',
  TASK_ASSIGNED: 'Assigned task',
  TASK_UPDATED: 'Updated task',
  TASK_ARCHIVED: 'Archived task',
  TASK_RESTORED: 'Restored task',
  DOCUMENT_UPLOADED: 'Uploaded document',
  DOCUMENT_ARCHIVED: 'Archived document',
  USER_CREATED: 'Created team member',
  USER_ROLE_CHANGED: 'Updated user role',
  USER_ACTIVATED: 'Activated user',
  USER_DEACTIVATED: 'Deactivated user',
  USER_PROFILE_UPDATED: 'Updated profile',
  SEEDED_DEMO_PROJECT: 'Initialized demo production',
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getDashboardApi();
      setData(response);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load dashboard metrics. Check that the API server is running.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Operations Overview"
          description="Live production metrics, deadlines, and activity across the studio."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Operations Overview"
          description="Live production metrics, deadlines, and activity across the studio."
        />
        <ErrorState
          title="Unable to load dashboard"
          description={error ?? 'Dashboard data is unavailable.'}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadDashboard()}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const { metrics, projectsByStatus, activeProjects, overdueTasks, upcomingDeadlines, recentActivity } =
    data;

  const statusTotal = projectsByStatus.reduce((acc, item) => acc + item.count, 0);

  const metricCards = [
    {
      label: 'Active Productions',
      value: metrics.activeProjectsCount,
      detail: 'Non-archived studio slates',
      href: '/projects',
      icon: FolderKanban,
      toneClass: 'text-[var(--accent-primary)] bg-[var(--accent-soft)]',
    },
    {
      label: 'Open Tasks',
      value: metrics.openTasksCount,
      detail: 'Across active deliverables',
      href: '/tasks',
      icon: CheckSquare,
      toneClass: 'text-[var(--ink-primary)] bg-[var(--bg-subtle)]',
    },
    {
      label: 'Overdue Tasks',
      value: metrics.overdueTasksCount,
      detail:
        metrics.overdueTasksCount > 0 ? 'Requires producer follow-up' : 'All deadlines on track',
      href: '/tasks',
      icon: AlertCircle,
      toneClass:
        metrics.overdueTasksCount > 0
          ? 'text-[var(--status-danger-text)] bg-[var(--status-danger-bg)]'
          : 'text-[var(--status-success-text)] bg-[var(--status-success-bg)]',
    },
    {
      label: 'Upcoming Deadlines',
      value: metrics.upcomingDeadlinesCount,
      detail: 'Due within the next 7 days',
      href: '/tasks',
      icon: CalendarClock,
      toneClass: 'text-[var(--status-warning-text)] bg-[var(--status-warning-bg)]',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description={`Live metrics calculated from persisted studio records · Updated ${formatShortDate(
          data.generatedAt,
        )}`}
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadDashboard()}
            >
              Refresh
            </Button>
            <Link
              href="/ai-briefs"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              AI Briefs ({metrics.pendingSuggestionsCount})
            </Link>
            <Link
              href="/projects"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent-primary)] px-4 text-sm font-medium text-white shadow-[var(--shadow-xs)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              All Projects
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <section aria-label="Operational metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group block rounded-[12px]">
              <Card className="transition-colors group-hover:border-[var(--border-strong)]">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      {card.label}
                    </span>
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-[8px]',
                        card.toneClass,
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{card.detail}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          {/* Status Distribution Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Productions by Stage</CardTitle>
              <CardDescription>
                Real-time distribution across non-archived production stages ({statusTotal} total)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {statusTotal === 0 ? (
                <EmptyState
                  title="No productions recorded yet"
                  description="Create your first production in Projects to visualize stage distribution."
                />
              ) : (
                <div className="space-y-3" role="list" aria-label="Project status breakdown">
                  {projectsByStatus.map((entry) => {
                    const meta = PROJECT_STATUS_META[entry.status];
                    const pct = Math.round((entry.count / statusTotal) * 100);
                    return (
                      <div key={entry.status} role="listitem" className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--ink-secondary)]">
                            {meta.label}
                          </span>
                          <span className="text-[var(--ink-muted)] tabular-nums">
                            {entry.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Productions Slate */}
          <section aria-label="Active productions" className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                  Active Productions
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Ordered by nearest target delivery date
                </p>
              </div>
              <Link
                href="/projects"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                View all
              </Link>
            </div>

            {activeProjects.length === 0 ? (
              <EmptyState
                title="No active productions"
                description="All current productions are completed or archived."
              />
            ) : (
              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Production</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Milestones</TableHead>
                      <TableHead className="text-right">Due Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeProjects.map((project) => {
                      const stMeta = PROJECT_STATUS_META[project.status];
                      const prMeta = PRIORITY_META[project.priority];
                      const msTotal = project.milestoneSummary.total;
                      const msDone = project.milestoneSummary.completed;
                      const msPct = msTotal > 0 ? Math.round((msDone / msTotal) * 100) : 0;

                      return (
                        <TableRow key={project.id}>
                          <TableCell>
                            <Link
                              href={`/projects/${project.id}`}
                              className="group flex flex-col"
                            >
                              <span className="font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent-primary)]">
                                {project.title}
                              </span>
                              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                                {project.code ? `${project.code} · ` : ''}
                                {project.tasksCount} tasks
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Badge tone={stMeta.tone} dot>
                              {stMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge tone={prMeta.tone}>{prMeta.label}</Badge>
                          </TableCell>
                          <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                            {project.owner.name}
                          </TableCell>
                          <TableCell>
                            <div className="w-24 space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
                                <span>
                                  {msDone}/{msTotal}
                                </span>
                                <span>{msPct}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]">
                                <div
                                  className="h-full rounded-full bg-[var(--accent-primary)]"
                                  style={{ width: `${msPct}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs font-medium text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                            {formatShortDate(project.dueDate)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </section>
        </div>

        {/* Right Rail: Overdue + Deadlines + Recent Activity */}
        <aside aria-label="Deadlines and recent activity" className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Overdue & Upcoming</CardTitle>
                <Link
                  href="/tasks"
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                >
                  All tasks
                </Link>
              </div>
              <CardDescription>Past-due items and next 14-day deliverables</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {overdueTasks.length === 0 && upcomingDeadlines.length === 0 ? (
                <p className="px-6 py-6 text-xs text-[var(--ink-muted)]">
                  No overdue or upcoming deadlines in the next 14 days.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {overdueTasks.map((task) => (
                    <div key={task.id} className="space-y-1.5 px-6 py-4">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/projects/${task.projectId}`}
                          className="text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {task.title}
                        </Link>
                        <Badge tone="danger" dot>
                          Overdue
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {task.project.code ?? task.project.title} ·{' '}
                        {task.assignee?.name ?? 'Unassigned'} · Due {formatShortDate(task.dueDate)}
                      </p>
                    </div>
                  ))}
                  {upcomingDeadlines.map((task) => {
                    const tMeta = TASK_STATUS_META[task.status];
                    return (
                      <div key={task.id} className="space-y-1.5 px-6 py-4">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/projects/${task.projectId}`}
                            className="text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)]"
                          >
                            {task.title}
                          </Link>
                          <Badge tone={tMeta.tone}>{tMeta.label}</Badge>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                          {task.project.code ?? task.project.title} ·{' '}
                          {task.assignee?.name ?? 'Unassigned'} · Due {formatShortDate(task.dueDate)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                Recent Activity
              </CardTitle>
              <CardDescription>Latest persisted studio audit events</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {recentActivity.length === 0 ? (
                <p className="px-6 py-6 text-xs text-[var(--ink-muted)]">
                  No activity logged yet.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {recentActivity.map((entry) => (
                    <li key={entry.id} className="space-y-1 px-6 py-3.5 text-xs">
                      <p className="text-[var(--ink-primary)]">
                        <strong>{entry.actor?.name ?? 'System'}</strong> ·{' '}
                        {ACTIVITY_LABELS[entry.action] ?? entry.action}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {entry.entityType} · {formatShortDate(entry.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
