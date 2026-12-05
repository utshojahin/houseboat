'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { ProjectFormDialog } from '@/components/projects/project-form-dialog';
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
import {
  formatShortDate,
  PRIORITY_META,
  PRIORITY_OPTIONS,
  PROJECT_STATUS_META,
  PROJECT_STATUS_OPTIONS,
  type ApiPriorityLevel,
  type ApiProjectStatus,
} from '@/lib/enum-labels';
import {
  createProjectApi,
  getProjectOwnersApi,
  listProjectsApi,
  type OwnerOption,
  type ProjectSummary,
  type SaveProjectPayload,
} from '@/lib/projects-api';

export default function ProjectsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const canManageProjects = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ApiProjectStatus>('');
  const [priorityFilter, setPriorityFilter] = useState<'' | ApiPriorityLevel>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listProjectsApi({
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
        includeArchived,
        page,
        limit: 10,
      });
      setProjects(response.items);
      setTotal(response.pagination.total);
      setTotalPages(response.pagination.totalPages);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load productions. Check that the API server is running.',
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, includeArchived, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchProjects();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchProjects]);

  useEffect(() => {
    void getProjectOwnersApi()
      .then((res) => setOwners(res.items))
      .catch(() => setOwners([]));
  }, []);

  async function handleCreateProject(payload: SaveProjectPayload) {
    const result = await createProjectApi(payload);
    pushToast({
      title: 'Production created',
      description: `"${result.project.title}" has been added.`,
      tone: 'success',
    });
    await fetchProjects();
  }

  function resetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setIncludeArchived(false);
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    debouncedSearch || statusFilter || priorityFilter || includeArchived,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage active productions, ownership, milestone pacing, and archived slates."
        actions={
          canManageProjects ? (
            <Button
              variant="primary"
              size="md"
              iconLeft={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              New Production
            </Button>
          ) : undefined
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-xs">
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, code, or owner..."
              aria-label="Search projects"
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | ApiProjectStatus);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All active stages</option>
              {PROJECT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-40">
            <Select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as '' | ApiPriorityLevel);
                setPage(1);
              }}
              aria-label="Filter by priority"
            >
              <option value="">All priorities</option>
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end">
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
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {/* Content States */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState
          title="Could not load productions"
          description={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void fetchProjects()}
            >
              Retry
            </Button>
          }
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No matching productions' : 'No productions yet'}
          description={
            hasActiveFilters
              ? 'No projects matched the current search or filter criteria.'
              : 'Create your first production record to begin tracking milestones and tasks.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : canManageProjects ? (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setCreateOpen(true)}
              >
                New Production
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block">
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
                  {projects.map((project) => {
                    const statusMeta = PROJECT_STATUS_META[project.status];
                    const priorityMeta = PRIORITY_META[project.priority];
                    const msTotal = project.milestoneSummary.total;
                    const msDone = project.milestoneSummary.completed;
                    const msPct = msTotal > 0 ? Math.round((msDone / msTotal) * 100) : 0;

                    return (
                      <TableRow key={project.id}>
                        <TableCell>
                          <Link
                            href={`/projects/${project.id}`}
                            className="group flex flex-col focus-visible:outline-2 rounded-[4px]"
                          >
                            <span className="font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                              {project.title}
                            </span>
                            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                              {project.code ? `${project.code} · ` : ''}
                              {project.tasksCount} tasks · {project.documentsCount} docs
                            </span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge tone={statusMeta.tone} dot>
                            {statusMeta.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
                        </TableCell>
                        <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                          {project.owner.name}
                        </TableCell>
                        <TableCell>
                          <div className="w-28 space-y-1">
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
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {projects.map((project) => {
              const statusMeta = PROJECT_STATUS_META[project.status];
              const priorityMeta = PRIORITY_META[project.priority];

              return (
                <Card key={project.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {project.code ? (
                          <p className="text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
                            {project.code}
                          </p>
                        ) : null}
                        <Link
                          href={`/projects/${project.id}`}
                          className="text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {project.title}
                        </Link>
                      </div>
                      <Badge tone={statusMeta.tone} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                      <span>Owner: {project.owner.name}</span>
                      <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <span className="text-[var(--ink-muted)] tabular-nums">
                        Due {formatShortDate(project.dueDate)}
                      </span>
                      <Link
                        href={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
              Showing page {page} of {totalPages} ({total} total productions)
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

      {createOpen ? (
        <ProjectFormDialog
          key="create-project-dialog"
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          owners={owners}
          defaultOwnerId={user?.id ?? owners[0]?.id ?? ''}
          onSubmit={handleCreateProject}
        />
      ) : null}
    </div>
  );
}
