'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import {
  PriorityBadge,
  ProjectStageBadge,
  TaskStatusBadge,
  BriefStatusBadge,
} from '@/components/operations/status-badges';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import {
  SYNTHETIC_BRIEFS,
  SYNTHETIC_PROJECTS,
  SYNTHETIC_TASKS,
  type ProjectStage,
} from '@/data/synthetic-operations';
import { cn } from '@/lib/cn';

const stageFilterOptions: Array<'All' | ProjectStage> = [
  'All',
  'In Production',
  'Post-Production',
  'Pre-Production',
  'On Hold',
];

const upcomingTasks = SYNTHETIC_TASKS.filter((t) => t.status !== 'Done')
  .slice()
  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  .slice(0, 4);

export default function DashboardPage() {
  const [selectedStage, setSelectedStage] = useState<'All' | ProjectStage>('All');

  const activeProjectsCount = SYNTHETIC_PROJECTS.filter((p) => p.stage !== 'On Hold').length;
  const openTasksCount = SYNTHETIC_TASKS.filter((t) => t.status !== 'Done').length;
  const overdueTasksCount = SYNTHETIC_TASKS.filter((t) => t.status === 'Overdue').length;
  const pendingBriefsCount = SYNTHETIC_BRIEFS.filter(
    (b) => b.reviewStatus === 'Pending Review',
  ).length;

  const filteredProjects =
    selectedStage === 'All'
      ? SYNTHETIC_PROJECTS
      : SYNTHETIC_PROJECTS.filter((project) => project.stage === selectedStage);

  const metrics = [
    {
      label: 'Active Productions',
      value: activeProjectsCount,
      detail: `${SYNTHETIC_PROJECTS.length} total tracked`,
      icon: FolderKanban,
      toneClass: 'text-[var(--accent-primary)] bg-[var(--accent-soft)]',
    },
    {
      label: 'Open Tasks',
      value: openTasksCount,
      detail: 'Across active units',
      icon: CheckSquare,
      toneClass: 'text-[var(--ink-primary)] bg-[var(--bg-subtle)]',
    },
    {
      label: 'Overdue Items',
      value: overdueTasksCount,
      detail: overdueTasksCount > 0 ? 'Requires producer follow-up' : 'All deadlines on track',
      icon: AlertCircle,
      toneClass:
        overdueTasksCount > 0
          ? 'text-[var(--status-danger-text)] bg-[var(--status-danger-bg)]'
          : 'text-[var(--status-success-text)] bg-[var(--status-success-bg)]',
    },
    {
      label: 'Pending Brief Reviews',
      value: pendingBriefsCount,
      detail: 'Awaiting human approval',
      icon: Sparkles,
      toneClass: 'text-[var(--status-warning-text)] bg-[var(--status-warning-bg)]',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Active productions, milestone pacing, and upcoming delivery deadlines across the studio."
        actions={
          <>
            <Link
              href="/ai-briefs"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Review AI Briefs
            </Link>
            <Link
              href="/projects"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent-primary)] px-4 text-sm font-medium text-white shadow-[var(--shadow-xs)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              View All Projects
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {/* KPI Metric Strip */}
      <section aria-label="Operational metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    {metric.label}
                  </span>
                  <span
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-[8px]',
                      metric.toneClass,
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
                  {metric.value}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">{metric.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Productions Table */}
        <section aria-label="Production slate" className="space-y-4 xl:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                Production Slate
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Synthetic studio projects structured for Phase 02 shell verification.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter productions by stage">
              {stageFilterOptions.map((stage) => {
                const active = selectedStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setSelectedStage(stage)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]',
                    )}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <EmptyState
              title="No productions in this stage"
              description="Adjust the stage filter to view other active or planned productions."
              action={
                <Button variant="secondary" size="sm" onClick={() => setSelectedStage('All')}>
                  Show all stages
                </Button>
              }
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
                    <TableHead className="text-right">Target Delivery</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProjects.map((project) => {
                    const progressPercent = Math.round(
                      (project.completedMilestones / project.totalMilestones) * 100,
                    );
                    return (
                      <TableRow key={project.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-[var(--ink-primary)]">
                              {project.title}
                            </span>
                            <span className="text-xs text-[var(--ink-muted)]">
                              {project.code} · {project.clientLabel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <ProjectStageBadge stage={project.stage} />
                        </TableCell>
                        <TableCell>
                          <PriorityBadge priority={project.priority} />
                        </TableCell>
                        <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                          {project.owner}
                        </TableCell>
                        <TableCell>
                          <div className="w-28 space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
                              <span>
                                {project.completedMilestones}/{project.totalMilestones}
                              </span>
                              <span>{progressPercent}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]">
                              <div
                                className="h-full rounded-full bg-[var(--accent-primary)]"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                          {project.dueDate}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </section>

        {/* Right Rail: Upcoming Deadlines & AI Brief Queue */}
        <aside aria-label="Deadlines and brief review queue" className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Upcoming Deadlines</CardTitle>
                <Link
                  href="/tasks"
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                >
                  All tasks
                </Link>
              </div>
              <CardDescription>Nearest deliverables requiring producer attention</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {upcomingTasks.map((task) => (
                <div key={task.id} className="flex flex-col gap-2 px-6 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium leading-snug text-[var(--ink-primary)]">
                      {task.title}
                    </p>
                    <TaskStatusBadge status={task.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                    <span>
                      {task.projectCode} · {task.assignee}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      {task.dueDate}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>AI Brief Queue</CardTitle>
                <Link
                  href="/ai-briefs"
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Open queue
                </Link>
              </div>
              <CardDescription>Human review required before record creation</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
              {SYNTHETIC_BRIEFS.slice(0, 2).map((brief) => (
                <div key={brief.id} className="space-y-1.5 px-6 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      {brief.proposedTitle}
                    </p>
                    <BriefStatusBadge status={brief.reviewStatus} />
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {brief.sourceName} · {brief.proposedTaskCount} draft tasks
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
