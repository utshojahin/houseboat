'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Edit3, Plus, RefreshCw, Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { MemberFormDialog } from '@/components/team/member-form-dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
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
  type BadgeTone,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { FALLBACK_ROLE_LABELS, type Role } from '@/lib/roles';
import {
  createTeamMemberApi,
  listTeamApi,
  updateTeamMemberApi,
  type CreateTeamMemberPayload,
  type TeamMemberRecord,
  type UpdateTeamMemberPayload,
} from '@/lib/team-api';

const ROLE_BADGE_TONE: Record<Role, BadgeTone> = {
  ADMIN: 'info',
  MANAGER: 'success',
  TEAM_MEMBER: 'neutral',
};

export default function TeamPage() {
  const { user, roles, refreshSession } = useAuth();
  const { pushToast } = useToast();

  const isAdmin = user?.role === 'ADMIN';
  const canFilterInactive = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | Role>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(1);

  const [members, setMembers] = useState<TeamMemberRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberRecord | null>(null);
  const [togglingMember, setTogglingMember] = useState<TeamMemberRecord | null>(null);
  const [toggleSubmitting, setToggleSubmitting] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listTeamApi({
        search: debouncedSearch,
        role: roleFilter,
        isActive: canFilterInactive ? statusFilter : '',
        page,
        limit: 10,
      });
      setMembers(response.items);
      setTotal(response.pagination.total);
      setTotalPages(response.pagination.totalPages);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load studio directory. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, canFilterInactive, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMembers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMembers]);

  async function handleCreateMember(payload: CreateTeamMemberPayload) {
    const result = await createTeamMemberApi(payload);
    pushToast({
      title: 'Team member created',
      description: `${result.member.name} added as ${result.member.roleLabel}.`,
      tone: 'success',
    });
    await fetchMembers();
  }

  async function handleUpdateMember(id: string, payload: UpdateTeamMemberPayload) {
    const result = await updateTeamMemberApi(id, payload);
    pushToast({
      title: 'Access updated',
      description: `${result.member.name} saved (${result.member.roleLabel}).`,
      tone: 'success',
    });
    if (user && id === user.id) {
      await refreshSession();
    }
    await fetchMembers();
  }

  async function handleConfirmStatusToggle() {
    if (!togglingMember) return;
    setToggleSubmitting(true);
    try {
      const nextActive = !togglingMember.isActive;
      await updateTeamMemberApi(togglingMember.id, { isActive: nextActive });
      pushToast({
        title: nextActive ? 'Account activated' : 'Account deactivated',
        description: nextActive
          ? `${togglingMember.name} can now sign in.`
          : `${togglingMember.name} can no longer authenticate.`,
        tone: nextActive ? 'success' : 'info',
      });
      setTogglingMember(null);
      await fetchMembers();
    } catch (err) {
      pushToast({
        title: 'Status change blocked',
        description: err instanceof ApiError ? err.message : 'Unable to update account status.',
        tone: 'error',
      });
    } finally {
      setToggleSubmitting(false);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  }

  const hasActiveFilters = Boolean(debouncedSearch || roleFilter || statusFilter);

  function labelForRole(key: Role): string {
    return roles.find((r) => r.key === key)?.label ?? FALLBACK_ROLE_LABELS[key];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Access"
        description="Studio directory, operational roles, and account activation controls."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/profile"
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              My Profile
            </Link>
            {isAdmin ? (
              <Button
                variant="primary"
                size="md"
                iconLeft={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingMember(null);
                  setDialogOpen(true);
                }}
              >
                Add Member
              </Button>
            ) : null}
          </div>
        }
      />

      {!isAdmin && user ? (
        <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]/35">
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                Signed in as <strong className="text-[var(--ink-primary)]">{user.roleLabel}</strong>.
                Role assignments and account activation are restricted to Admins; you can update your
                own operational details on your Profile page.
              </p>
            </div>
            <Link
              href="/profile"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline shrink-0"
            >
              Manage my profile
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-xs">
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, title, department..."
              aria-label="Search team directory"
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="w-full sm:w-48">
            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as '' | Role);
                setPage(1);
              }}
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              <option value="ADMIN">{labelForRole('ADMIN')}</option>
              <option value="MANAGER">{labelForRole('MANAGER')}</option>
              <option value="TEAM_MEMBER">{labelForRole('TEAM_MEMBER')}</option>
            </Select>
          </div>

          {canFilterInactive ? (
            <div className="w-full sm:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as '' | 'true' | 'false');
                  setPage(1);
                }}
                aria-label="Filter by account status"
              >
                <option value="">All statuses</option>
                <option value="true">Active only</option>
                <option value="false">Inactive only</option>
              </Select>
            </div>
          ) : null}
        </div>

        {hasActiveFilters ? (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Reset
          </Button>
        ) : null}
      </div>

      {/* Directory States */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          title="Could not load team directory"
          description={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void fetchMembers()}
            >
              Retry
            </Button>
          }
        />
      ) : members.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No matching team members' : 'No team members found'}
          description={
            hasActiveFilters
              ? 'Adjust your search or role/status filters to view other colleagues.'
              : 'Add a studio member account to begin assigning projects and tasks.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Member</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Workload</TableHead>
                    <TableHead>Status</TableHead>
                    {isAdmin ? <TableHead className="text-right">Access Controls</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => {
                    const isSelf = user?.id === member.id;
                    return (
                      <TableRow key={member.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]"
                            >
                              {member.name
                                .split(' ')
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0]?.toUpperCase() ?? '')
                                .join('')}
                            </span>
                            <div className="flex flex-col">
                              <span className="font-medium text-[var(--ink-primary)]">
                                {member.name}
                                {isSelf ? (
                                  <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-muted)]">
                                    (You)
                                  </span>
                                ) : null}
                              </span>
                              <span className="text-xs text-[var(--ink-muted)]">
                                {member.jobTitle ? `${member.jobTitle} · ` : ''}
                                {member.email}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-[var(--ink-secondary)]">
                          {member.department || '—'}
                        </TableCell>
                        <TableCell>
                          <Badge tone={ROLE_BADGE_TONE[member.role]}>{member.roleLabel}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                          {member.ownedProjectsCount} projects · {member.assignedTasksCount} tasks
                        </TableCell>
                        <TableCell>
                          <Badge tone={member.isActive ? 'success' : 'neutral'} dot>
                            {member.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        {isAdmin ? (
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                iconLeft={<Edit3 className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  setEditingMember(member);
                                  setDialogOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isSelf}
                                title={
                                  isSelf ? 'You cannot deactivate your own account' : undefined
                                }
                                iconLeft={
                                  member.isActive ? (
                                    <UserX className="h-3.5 w-3.5 text-[var(--status-danger-text)]" />
                                  ) : (
                                    <UserCheck className="h-3.5 w-3.5 text-[var(--status-success-text)]" />
                                  )
                                }
                                onClick={() => setTogglingMember(member)}
                              >
                                {member.isActive ? 'Deactivate' : 'Activate'}
                              </Button>
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {members.map((member) => {
              const isSelf = user?.id === member.id;
              return (
                <Card key={member.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {member.name}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {member.jobTitle || member.email}
                        </p>
                      </div>
                      <Badge tone={member.isActive ? 'success' : 'neutral'} dot>
                        {member.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Badge tone={ROLE_BADGE_TONE[member.role]}>{member.roleLabel}</Badge>
                      <span className="text-[var(--ink-muted)]">
                        {member.department || 'No department'}
                      </span>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditingMember(member);
                            setDialogOpen(true);
                          }}
                        >
                          Manage Access
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSelf}
                          onClick={() => setTogglingMember(member)}
                        >
                          {member.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
              Showing page {page} of {totalPages} ({total} total accounts)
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

      {dialogOpen ? (
        <MemberFormDialog
          key={`member-dialog-${editingMember?.id ?? 'new'}`}
          open={dialogOpen}
          onClose={() => {
            setDialogOpen(false);
            setEditingMember(null);
          }}
          roles={roles}
          currentUserId={user?.id ?? ''}
          initialMember={editingMember}
          onCreate={handleCreateMember}
          onUpdate={handleUpdateMember}
        />
      ) : null}

      <Dialog
        open={Boolean(togglingMember)}
        onClose={() => setTogglingMember(null)}
        size="sm"
        title={togglingMember?.isActive ? 'Deactivate Account?' : 'Activate Account?'}
        description={
          togglingMember?.isActive
            ? 'Deactivated users are immediately blocked from authenticating or accessing protected routes.'
            : 'Activated users will regain sign-in access under their assigned role.'
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTogglingMember(null)}
              disabled={toggleSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant={togglingMember?.isActive ? 'danger' : 'primary'}
              size="sm"
              loading={toggleSubmitting}
              onClick={() => void handleConfirmStatusToggle()}
            >
              {togglingMember?.isActive ? 'Deactivate Account' : 'Activate Account'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-secondary)]">
          Account: <strong className="text-[var(--ink-primary)]">{togglingMember?.name}</strong> (
          {togglingMember?.email})
        </p>
      </Dialog>
    </div>
  );
}
