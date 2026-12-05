'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  Edit3,
  FileText,
  ListChecks,
  Plus,
  RefreshCw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { MilestoneFormDialog } from '@/components/projects/milestone-form-dialog';
import { ProjectFormDialog } from '@/components/projects/project-form-dialog';
import { TaskDetailDialog } from '@/components/tasks/task-detail-dialog';
import { TaskFormDialog } from '@/components/tasks/task-form-dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  MetricCardSkeleton,
  Select,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  formatShortDate,
  MILESTONE_STATUS_META,
  MILESTONE_STATUS_OPTIONS,
  PRIORITY_META,
  PROJECT_STATUS_META,
  TASK_STATUS_META,
  type ApiMilestoneStatus,
} from '@/lib/enum-labels';
import {
  archiveProjectApi,
  createMilestoneApi,
  deleteMilestoneApi,
  getProjectApi,
  getProjectOwnersApi,
  restoreProjectApi,
  updateMilestoneApi,
  updateProjectApi,
  type MilestoneRecord,
  type OwnerOption,
  type ProjectDetail,
  type SaveMilestonePayload,
  type SaveProjectPayload,
} from '@/lib/projects-api';
import { createTaskApi, updateTaskApi, type SaveTaskPayload, type TaskRecord } from '@/lib/tasks-api';

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();
  const { pushToast } = useToast();

  const canManageProjects = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [archiveSubmitting, setArchiveSubmitting] = useState(false);

  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<MilestoneRecord | null>(null);
  const [deletingMilestone, setDeletingMilestone] = useState<MilestoneRecord | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [editingLinkedTask, setEditingLinkedTask] = useState<TaskRecord | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getProjectApi(id);
      setProject(response.project);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load production details. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProject();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProject]);

  useEffect(() => {
    void getProjectOwnersApi()
      .then((res) => setOwners(res.items))
      .catch(() => setOwners([]));
  }, []);

  async function handleUpdateProject(payload: SaveProjectPayload) {
    if (!project) return;
    await updateProjectApi(project.id, payload);
    pushToast({
      title: 'Production updated',
      description: 'Changes have been saved.',
      tone: 'success',
    });
    await loadProject();
  }

  async function handleArchiveOrRestore() {
    if (!project) return;
    setArchiveSubmitting(true);
    try {
      if (project.archivedAt) {
        await restoreProjectApi(project.id);
        pushToast({
          title: 'Production restored',
          description: `"${project.title}" returned to active operations.`,
          tone: 'success',
        });
      } else {
        await archiveProjectApi(project.id);
        pushToast({
          title: 'Production archived',
          description: `"${project.title}" moved to archive.`,
          tone: 'info',
        });
      }
      setArchiveConfirmOpen(false);
      await loadProject();
    } catch (err) {
      pushToast({
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Unable to update archive status.',
        tone: 'error',
      });
    } finally {
      setArchiveSubmitting(false);
    }
  }

  async function handleSaveMilestone(payload: SaveMilestonePayload) {
    if (!project) return;
    if (editingMilestone) {
      await updateMilestoneApi(project.id, editingMilestone.id, payload);
      pushToast({
        title: 'Milestone updated',
        description: `"${payload.title}" saved.`,
        tone: 'success',
      });
    } else {
      await createMilestoneApi(project.id, payload);
      pushToast({
        title: 'Milestone added',
        description: `"${payload.title}" added to production schedule.`,
        tone: 'success',
      });
    }
    await loadProject();
  }

  async function handleQuickMilestoneStatus(
    milestone: MilestoneRecord,
    nextStatus: ApiMilestoneStatus,
  ) {
    if (!project) return;
    try {
      await updateMilestoneApi(project.id, milestone.id, { status: nextStatus });
      pushToast({
        title: 'Milestone status updated',
        description: `${milestone.title} marked ${MILESTONE_STATUS_META[nextStatus].label}.`,
        tone: 'success',
      });
      await loadProject();
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Could not update milestone status.',
        tone: 'error',
      });
    }
  }

  async function handleDeleteMilestone() {
    if (!project || !deletingMilestone) return;
    setDeleteSubmitting(true);
    try {
      await deleteMilestoneApi(project.id, deletingMilestone.id);
      pushToast({
        title: 'Milestone removed',
        description: `"${deletingMilestone.title}" was removed.`,
        tone: 'info',
      });
      setDeletingMilestone(null);
      await loadProject();
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to remove milestone.',
        tone: 'error',
      });
    } finally {
      setDeleteSubmitting(false);
    }
  }

  async function handleSaveLinkedTask(payload: SaveTaskPayload) {
    if (editingLinkedTask) {
      await updateTaskApi(editingLinkedTask.id, payload);
      pushToast({
        title: 'Task updated',
        description: `"${payload.title}" saved.`,
        tone: 'success',
      });
    } else {
      await createTaskApi(payload);
      pushToast({
        title: 'Task created',
        description: `"${payload.title}" added to ${project?.title}.`,
        tone: 'success',
      });
    }
    setEditingLinkedTask(null);
    await loadProject();
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Projects
        </Link>
        <ErrorState
          title="Unable to open production"
          description={error ?? 'This production could not be found.'}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadProject()}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const statusMeta = PROJECT_STATUS_META[project.status];
  const priorityMeta = PRIORITY_META[project.priority];
  const totalMilestones = project.milestones.length;
  const completedMilestones = project.milestones.filter(
    (m) => m.status === 'COMPLETED',
  ).length;
  const milestonePct =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Projects
        </Link>
      </div>

      <PageHeader
        title={project.title}
        description={
          project.description ||
          'No production summary recorded yet. Add scope notes via Edit Production.'
        }
        actions={
          canManageProjects ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => setEditProjectOpen(true)}
              >
                Edit Production
              </Button>
              <Button
                variant={project.archivedAt ? 'primary' : 'secondary'}
                size="sm"
                iconLeft={
                  project.archivedAt ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => setArchiveConfirmOpen(true)}
              >
                {project.archivedAt ? 'Restore' : 'Archive'}
              </Button>
            </>
          ) : undefined
        }
      />

      {/* Metadata Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-2 p-5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Stage & Priority</span>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta.tone} dot>
                {statusMeta.label}
              </Badge>
              <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
            </div>
            {project.code ? (
              <p className="text-xs text-[var(--ink-muted)] tabular-nums">Code: {project.code}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Production Owner
            </span>
            <p className="text-sm font-semibold text-[var(--ink-primary)]">{project.owner.name}</p>
            <p className="text-xs text-[var(--ink-muted)]">
              {project.owner.jobTitle || project.owner.email}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Schedule Window
            </span>
            <p className="text-sm font-semibold text-[var(--ink-primary)] tabular-nums">
              {formatShortDate(project.startDate)} → {formatShortDate(project.dueDate)}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">UTC stored · Local display</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Milestone Progress</span>
            <p className="text-sm font-semibold text-[var(--ink-primary)] tabular-nums">
              {completedMilestones} of {totalMilestones} completed ({milestonePct}%)
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                style={{ width: `${milestonePct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Split: Milestones + Linked Work */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section aria-label="Production milestones" className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                Production Milestones
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Key delivery checkpoints and approval gates for this production.
              </p>
            </div>
            {canManageProjects ? (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Plus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingMilestone(null);
                  setMilestoneDialogOpen(true);
                }}
              >
                Add Milestone
              </Button>
            ) : null}
          </div>

          {project.milestones.length === 0 ? (
            <EmptyState
              title="No milestones defined yet"
              description="Break this production into clear schedule checkpoints such as pre-production lock, shoot wrap, and final mix."
              action={
                canManageProjects ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setEditingMilestone(null);
                      setMilestoneDialogOpen(true);
                    }}
                  >
                    Add first milestone
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {project.milestones.map((milestone) => {
                const msMeta = MILESTONE_STATUS_META[milestone.status];
                return (
                  <Card key={milestone.id}>
                    <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                            #{milestone.sortOrder}
                          </span>
                          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                            {milestone.title}
                          </h3>
                          <Badge tone={msMeta.tone} dot>
                            {msMeta.label}
                          </Badge>
                        </div>
                        {milestone.description ? (
                          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                            {milestone.description}
                          </p>
                        ) : null}
                        <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                          Target date: {formatShortDate(milestone.dueDate)}
                        </p>
                      </div>

                      {canManageProjects ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="w-36">
                            <Select
                              value={milestone.status}
                              onChange={(e) =>
                                void handleQuickMilestoneStatus(
                                  milestone,
                                  e.target.value as ApiMilestoneStatus,
                                )
                              }
                              aria-label={`Update status for ${milestone.title}`}
                              className="h-8 text-xs"
                            >
                              {MILESTONE_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${milestone.title}`}
                            onClick={() => {
                              setEditingMilestone(milestone);
                              setMilestoneDialogOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${milestone.title}`}
                            onClick={() => setDeletingMilestone(milestone)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-[var(--status-danger-text)]"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Linked Tasks & Documents Summary */}
        <aside aria-label="Linked deliverables" className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <ListChecks
                    className="h-4 w-4 text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                  Tasks ({project.tasksCount})
                </CardTitle>
                <div className="flex items-center gap-2">
                  {canManageProjects && !project.archivedAt ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      iconLeft={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => setAddTaskOpen(true)}
                    >
                      Add
                    </Button>
                  ) : null}
                  <Link
                    href="/tasks"
                    className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    All tasks
                  </Link>
                </div>
              </div>
              <CardDescription>
                Deliverables linked to this production
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {project.tasks.length === 0 ? (
                <p className="px-6 py-5 text-xs text-[var(--ink-muted)]">
                  No tasks linked to this project yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {project.tasks.map((task) => {
                    const tMeta = TASK_STATUS_META[task.status];
                    return (
                      <div key={task.id} className="space-y-1.5 px-6 py-4">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailTaskId(task.id)}
                            className="text-left text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                          >
                            {task.title}
                          </button>
                          <Badge tone={tMeta.tone}>{tMeta.label}</Badge>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                          {task.assignee?.name ?? 'Unassigned'} · Due{' '}
                          {formatShortDate(task.dueDate)}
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
                <FileText
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                Documents ({project.documentsCount})
              </CardTitle>
              <CardDescription>
                Private document attachments and call sheets arrive in Phase 08.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                {project.documentsCount} persisted document metadata record(s) linked to this
                production.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {editProjectOpen ? (
        <ProjectFormDialog
          key={`edit-${project.id}-${project.updatedAt}`}
          open={editProjectOpen}
          onClose={() => setEditProjectOpen(false)}
          owners={owners}
          defaultOwnerId={project.ownerId}
          initialProject={project}
          onSubmit={handleUpdateProject}
        />
      ) : null}

      {milestoneDialogOpen ? (
        <MilestoneFormDialog
          key={`ms-${editingMilestone?.id ?? 'new'}-${project.updatedAt}`}
          open={milestoneDialogOpen}
          onClose={() => {
            setMilestoneDialogOpen(false);
            setEditingMilestone(null);
          }}
          initialMilestone={editingMilestone}
          onSubmit={handleSaveMilestone}
        />
      ) : null}

      <Dialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        size="sm"
        title={project.archivedAt ? 'Restore Production?' : 'Archive Production?'}
        description={
          project.archivedAt
            ? 'This will return the production to active project listings.'
            : 'Archived productions are hidden from default lists while preserving all history.'
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setArchiveConfirmOpen(false)}
              disabled={archiveSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant={project.archivedAt ? 'primary' : 'danger'}
              size="sm"
              loading={archiveSubmitting}
              onClick={() => void handleArchiveOrRestore()}
            >
              {project.archivedAt ? 'Restore Production' : 'Archive Production'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-secondary)]">
          Production: <strong className="text-[var(--ink-primary)]">{project.title}</strong>
        </p>
      </Dialog>

      <Dialog
        open={Boolean(deletingMilestone)}
        onClose={() => setDeletingMilestone(null)}
        size="sm"
        title="Remove Milestone?"
        description="This action permanently deletes the selected milestone from this production."
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingMilestone(null)}
              disabled={deleteSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteSubmitting}
              onClick={() => void handleDeleteMilestone()}
            >
              Delete Milestone
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-secondary)]">
          Milestone:{' '}
          <strong className="text-[var(--ink-primary)]">{deletingMilestone?.title}</strong>
        </p>
      </Dialog>

      {addTaskOpen ? (
        <TaskFormDialog
          key={`project-task-${editingLinkedTask?.id ?? 'new'}-${project.id}`}
          open={addTaskOpen}
          onClose={() => {
            setAddTaskOpen(false);
            setEditingLinkedTask(null);
          }}
          projects={[project]}
          assignees={owners}
          lockedProjectId={project.id}
          initialTask={editingLinkedTask}
          onSubmit={handleSaveLinkedTask}
        />
      ) : null}

      <TaskDetailDialog
        taskId={detailTaskId}
        currentUserId={user?.id ?? ''}
        canManageTasks={canManageProjects}
        onClose={() => setDetailTaskId(null)}
        onEditRequested={(task) => {
          setEditingLinkedTask(task);
          setAddTaskOpen(true);
        }}
        onMutated={loadProject}
      />
    </div>
  );
}
