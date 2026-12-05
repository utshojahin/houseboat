'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Dialog, FormField, Input, Select } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { FALLBACK_ROLE_LABELS, type Role, type RoleDefinition } from '@/lib/roles';
import type {
  CreateTeamMemberPayload,
  TeamMemberRecord,
  UpdateTeamMemberPayload,
} from '@/lib/team-api';

interface MemberFormDialogProps {
  open: boolean;
  onClose: () => void;
  roles: RoleDefinition[];
  currentUserId: string;
  initialMember?: TeamMemberRecord | null;
  onCreate: (payload: CreateTeamMemberPayload) => Promise<void>;
  onUpdate: (id: string, payload: UpdateTeamMemberPayload) => Promise<void>;
}

const ROLE_KEYS: Role[] = ['ADMIN', 'MANAGER', 'TEAM_MEMBER'];

export function MemberFormDialog({
  open,
  onClose,
  roles,
  currentUserId,
  initialMember,
  onCreate,
  onUpdate,
}: MemberFormDialogProps) {
  const isEditing = Boolean(initialMember?.id);
  const isSelf = Boolean(initialMember && initialMember.id === currentUserId);

  const [name, setName] = useState(initialMember?.name ?? '');
  const [email, setEmail] = useState(initialMember?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(initialMember?.role ?? 'TEAM_MEMBER');
  const [jobTitle, setJobTitle] = useState(initialMember?.jobTitle ?? '');
  const [department, setDepartment] = useState(initialMember?.department ?? '');
  const [isActive, setIsActive] = useState(initialMember?.isActive ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function labelForRole(key: Role): string {
    return roles.find((r) => r.key === key)?.label ?? FALLBACK_ROLE_LABELS[key];
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    if (!isEditing) {
      if (!email.trim().includes('@')) {
        setError('Please enter a valid work email address.');
        return;
      }
      if (password.length < 8) {
        setError('Initial password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isEditing && initialMember) {
        await onUpdate(initialMember.id, {
          name: name.trim(),
          jobTitle: jobTitle.trim() ? jobTitle.trim() : null,
          department: department.trim() ? department.trim() : null,
          role,
          isActive,
        });
      } else {
        await onCreate({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          jobTitle: jobTitle.trim() ? jobTitle.trim() : undefined,
          department: department.trim() ? department.trim() : undefined,
          isActive,
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to save team member. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="md"
      title={isEditing ? 'Manage Team Member Access' : 'Add Studio Team Member'}
      description={
        isEditing
          ? 'Update operational profile, role assignment, or account status.'
          : 'Provision a new operational account with hashed credentials and role assignment.'
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="member-form" variant="primary" size="sm" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Account'}
          </Button>
        </>
      }
    >
      <form id="member-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Full Name" htmlFor="mf-name" required>
            <Input
              id="mf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Devon Brooks"
              disabled={submitting}
            />
          </FormField>

          <FormField label="Work Email" htmlFor="mf-email" required={!isEditing}>
            <Input
              id="mf-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="devon@houseboat.example"
              disabled={submitting || isEditing}
            />
          </FormField>
        </div>

        {!isEditing ? (
          <FormField
            label="Initial Password"
            htmlFor="mf-password"
            required
            hint="Hashed with bcrypt before storage; minimum 8 characters."
          >
            <Input
              id="mf-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              disabled={submitting}
            />
          </FormField>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Job Title" htmlFor="mf-title">
            <Input
              id="mf-title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g., Digital Imaging Technician"
              disabled={submitting}
            />
          </FormField>

          <FormField label="Department" htmlFor="mf-dept">
            <Input
              id="mf-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g., Camera & Data"
              disabled={submitting}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Access Role" htmlFor="mf-role" required>
            <Select
              id="mf-role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              disabled={submitting}
            >
              {ROLE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {labelForRole(key)}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="Account Status"
            htmlFor="mf-active"
            hint={isSelf ? 'You cannot deactivate your own active session.' : undefined}
          >
            <Select
              id="mf-active"
              value={isActive ? 'true' : 'false'}
              onChange={(e) => setIsActive(e.target.value === 'true')}
              disabled={submitting || isSelf}
            >
              <option value="true">Active (can sign in)</option>
              <option value="false">Inactive (sign-in blocked)</option>
            </Select>
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}
