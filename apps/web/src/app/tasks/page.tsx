'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Columns3, List, Plus, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { TaskDetailDialog } from '@/components/tasks/task-detail-dialog';
import { TaskFormDialog } from '@/components/tasks/task-form-dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import {
  formatShortDate,
  PRIORITY_META,
  PRIORITY_OPTIONS,
  TASK_DUE_FILTER_OPTIONS,
  TASK_STATUS_META,
  TASK_STATUS_OPTIONS,
  type ApiPriorityLevel,
  type ApiTaskDueFilter,
  type ApiTaskStatus,
} from '@/lib/enum-labels';
import {
  getProjectOwnersApi,
  listProjectsApi,
  type OwnerOption,
  type ProjectSummary,
} from '@/lib/projects-api';
import {
  createTaskApi,
  listTasksApi,
  updateTaskApi,
  type SaveTaskPayload,
  type TaskRecord,
} from '@/lib/tasks-api';

type ViewMode = 'list' | 'board';

const BOARD_COLUMNS: Array<{ status: ApiTaskStatus; label: string }> = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'IN_REVIEW', label: 'In Review' },
  { status: 'BLOCKED', label: 'Blocked' },
  { status: 'DONE', label: 'Done' },
];

export default function TasksPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const canManageTasks = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ApiTaskStatus>('');
  const [priorityFilter, setPriorityFilter] = useState<'' | ApiPriorityLevel>('');
  const [dueFilter, setDueFilter] = useState<'' | ApiTaskDueFilter>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [assignees, setAssignees] = useState<OwnerOption[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listTasksApi({
        search: debouncedSearch,
        projectId: projectFilter || undefined,
        unassignedOnly: assigneeFilter === 'UNASSIGNED',
        assigneeId:
          assigneeFilter && assigneeFilter !== 'UNASSIGNED' ? assigneeFilter : undefined,
        status: statusFilter,
        priority: priorityFilter,
        dueFilter,
        includeArchived,
        page: viewMode === 'board' ? 1 : page,
        limit: viewMode === 'board' ? 50 : 10,
      });
      setTasks(response.items);
      setTotal(response.pagination.total);
      setTotalPages(response.pagination.totalPages);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load tasks. Check that the API server is running.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    projectFilter,
    assigneeFilter,
    statusFilter,
    priorityFilter,
    dueFilter,
    includeArchived,
    page,
    viewMode,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchTasks();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchTasks]);

  useEffect(() => {
    void listProjectsApi({ limit: 50 })
      .then((res) => setProjects(res.items))
      .catch(() => setProjects([]));
    void getProjectOwnersApi()
      .then((res) => setAssignees(res.items))
      .catch(() => setAssignees([]));
  }, []);

  async function handleSaveTask(payload: SaveTaskPayload) {
    if (editingTask) {
      await updateTaskApi(editingTask.id, payload);
      pushToast({
        title: 'Task updated',
        description: `"${payload.title}" has been saved.`,
        tone: 'success',
      });
    } else {
      await createTaskApi(payload);
      pushToast({
        title: 'Task created',
        description: `"${payload.title}" has been added.`,
        tone: 'success',
      });
    }
    setEditingTask(null);
    await fetchTasks();
  }

  async function handleInlineStatusChange(task: TaskRecord, nextStatus: ApiTaskStatus) {
    try {
      await updateTaskApi(task.id, { status: nextStatus });
      pushToast({
        title: 'Status updated',
        description: `"${task.title}" moved to ${TASK_STATUS_META[nextStatus].label}.`,
        tone: 'success',
      });
      await fetchTasks();
    } catch (err) {
      pushToast({
        title: 'Update blocked',
        description: err instanceof ApiError ? err.message : 'Unable to update task status.',
        tone: 'error',
      });
    }
  }

  function resetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setProjectFilter('');
    setAssigneeFilter('');
    setStatusFilter('');
    setPriorityFilter('');
    setDueFilter('');
    setIncludeArchived(false);
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      projectFilter ||
      assigneeFilter ||
      statusFilter ||
      priorityFilter ||
      dueFilter ||
      includeArchived,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Assign production deliverables, track due dates, and audit status changes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Task view mode"
              className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  viewMode === 'list'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                aria-pressed={viewMode === 'board'}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  viewMode === 'board'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                Board
              </button>
            </div>

            {canManageTasks ? (
              <Button
                variant="primary"
                size="md"
                iconLeft={<Plus className="h-4 w-4" />}
                disabled={projects.length === 0}
                onClick={() => {
                  setEditingTask(null);
                  setFormOpen(true);
                }}
              >
                New Task
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Filter Grid */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            leadingIcon={<Search className="h-4 w-4" />}
          />

          <Select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by production"
          >
            <option value="">All productions</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `${p.code} — ${p.title}` : p.title}
              </option>
            ))}
          </Select>

          <Select
            value={assigneeFilter}
            onChange={(e) => {
              setAssigneeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by assignee"
          >
            <option value="">All assignees</option>
            <option value="UNASSIGNED">Unassigned</option>
            {assignees.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as '' | ApiTaskStatus);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {TASK_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>

          <Select
            value={dueFilter}
            onChange={(e) => {
              setDueFilter(e.target.value as '' | ApiTaskDueFilter);
              setPage(1);
            }}
            aria-label="Filter by due date"
          >
            <option value="">All due dates</option>
            {TASK_DUE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-40">
              <Select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value as '' | ApiPriorityLevel);
                  setPage(1);
                }}
                aria-label="Filter by priority"
                className="h-8 text-xs"
              >
                <option value="">All priorities</option>
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
              />
              Include archived
            </label>
          </div>
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          ) : null}
        </div>
      </div>

      {/* Main States */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState
          title="Could not load tasks"
          description={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void fetchTasks()}
            >
              Retry
            </Button>
          }
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No tasks match your filters' : 'No tasks created yet'}
          description={
            hasActiveFilters
              ? 'Adjust one or more filters to view other deliverables.'
              : 'Create a task within an active production to assign ownership and track due dates.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : canManageTasks && projects.length > 0 ? (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Plus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingTask(null);
                  setFormOpen(true);
                }}
              >
                New Task
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {BOARD_COLUMNS.map((column) => {
            const colTasks = tasks.filter((t) => t.status === column.status);
            return (
              <section
                key={column.status}
                aria-label={`${column.label} column`}
                className="flex flex-col rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                    {column.label}
                  </h2>
                  <Badge tone="neutral">{colTasks.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="rounded-[8px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 px-3 py-4 text-center text-[11px] text-[var(--ink-muted)]">
                      No items
                    </p>
                  ) : (
                    colTasks.map((task) => (
                      <Card key={task.id}>
                        <CardContent className="space-y-2.5 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailTaskId(task.id)}
                              className="text-left text-xs font-semibold leading-snug text-[var(--ink-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                            >
                              {task.title}
                            </button>
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            {task.project.code ?? task.project.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={PRIORITY_META[task.priority].tone}>
                              {PRIORITY_META[task.priority].label}
                            </Badge>
                            {task.isOverdue ? (
                              <Badge tone="danger" dot>
                                Overdue
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
                            <span>{task.assignee?.name ?? 'Unassigned'}</span>
                            <span>{formatShortDate(task.dueDate)}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Task</TableHead>
                  <TableHead>Production</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead className="text-right">Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => {
                  const statusMeta = TASK_STATUS_META[task.status];
                  const priorityMeta = PRIORITY_META[task.priority];
                  const canUpdateStatus =
                    canManageTasks || (user !== null && task.assigneeId === user.id);

                  return (
                    <TableRow key={task.id}>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailTaskId(task.id)}
                            className="text-left font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                          >
                            {task.title}
                          </button>
                          {task.isOverdue ? (
                            <div>
                              <Badge tone="danger" dot>
                                Overdue
                              </Badge>
                            </div>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/projects/${task.projectId}`}
                          className="flex flex-col hover:text-[var(--accent-primary)]"
                        >
                          {task.project.code ? (
                            <span className="text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
                              {task.project.code}
                            </span>
                          ) : null}
                          <span className="text-xs text-[var(--ink-secondary)]">
                            {task.project.title}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {canUpdateStatus ? (
                          <div className="w-36">
                            <Select
                              value={task.status}
                              onChange={(e) =>
                                void handleInlineStatusChange(
                                  task,
                                  e.target.value as ApiTaskStatus,
                                )
                              }
                              aria-label={`Change status for ${task.title}`}
                              className="h-8 text-xs"
                            >
                              {TASK_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                        ) : (
                          <Badge tone={statusMeta.tone} dot>
                            {statusMeta.label}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
                      </TableCell>
                      <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                        {task.assignee?.name ?? (
                          <span className="text-xs text-[var(--ink-muted)]">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs font-medium text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                        {formatShortDate(task.dueDate)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
              Showing page {page} of {totalPages} ({total} total tasks)
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen ? (
        <TaskFormDialog
          key={`task-form-${editingTask?.id ?? 'new'}`}
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingTask(null);
          }}
          projects={projects}
          assignees={assignees}
          initialTask={editingTask}
          onSubmit={handleSaveTask}
        />
      ) : null}

      <TaskDetailDialog
        taskId={detailTaskId}
        currentUserId={user?.id ?? ''}
        canManageTasks={canManageTasks}
        onClose={() => setDetailTaskId(null)}
        onEditRequested={(task) => {
          setEditingTask(task);
          setFormOpen(true);
        }}
        onMutated={fetchTasks}
      />
    </div>
  );
}
