'use client';

import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import { RoleBadge } from '@/components/operations/status-badges';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { SYNTHETIC_TEAM } from '@/data/synthetic-operations';

export default function TeamPage() {
  const { user, roles } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description="Studio roster and configurable role-based access definitions enforced by the API."
      />

      {user ? (
        <Card>
          <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                Active Session & Role Permissions
              </CardTitle>
              <CardDescription>
                Signed in as {user.name} ({user.email})
              </CardDescription>
            </div>
            <Badge tone="info">{user.roleLabel}</Badge>
          </CardHeader>
          {roles.length > 0 ? (
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {roles.map((roleDef) => {
                const isCurrent = roleDef.key === user.role;
                return (
                  <div
                    key={roleDef.key}
                    className={
                      isCurrent
                        ? 'rounded-[10px] border border-[var(--accent-border)] bg-[var(--accent-soft)]/45 p-4'
                        : 'rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4'
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--ink-primary)]">
                        {roleDef.label}
                      </span>
                      {isCurrent ? <Badge tone="info">Current</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {roleDef.description}
                    </p>
                    <ul className="mt-3 space-y-1 text-xs text-[var(--ink-muted)]">
                      {roleDef.capabilities.map((cap) => (
                        <li key={cap}>• {cap}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </CardContent>
          ) : null}
        </Card>
      ) : null}

      <TableContainer>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Member</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Account Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SYNTHETIC_TEAM.map((member) => (
              <TableRow key={member.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      {member.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-medium text-[var(--ink-primary)]">{member.name}</span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {member.title} · {member.email}
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-[var(--ink-secondary)]">{member.department}</TableCell>
                <TableCell>
                  <RoleBadge role={member.role} />
                </TableCell>
                <TableCell>
                  <Badge tone={member.isActive ? 'success' : 'neutral'} dot>
                    {member.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
