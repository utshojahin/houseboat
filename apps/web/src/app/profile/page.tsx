'use client';

import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Check, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import { PageHeader } from '@/components/layout/page-header';
import {
  AccessDeniedState,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  FormField,
  Input,
  Skeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { getMyProfileApi, updateMyProfileApi, type TeamMemberRecord } from '@/lib/team-api';

export default function ProfilePage() {
  const { user, roles, refreshSession } = useAuth();
  const { pushToast } = useToast();

  const [profile, setProfile] = useState<TeamMemberRecord | null>(null);
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyProfileApi();
      setProfile(res.member);
      setName(res.member.name);
      setJobTitle(res.member.jobTitle ?? '');
      setDepartment(res.member.department ?? '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateMyProfileApi({
        name: name.trim(),
        jobTitle: jobTitle.trim() ? jobTitle.trim() : null,
        department: department.trim() ? department.trim() : null,
      });
      setProfile(res.member);
      await refreshSession();
      pushToast({
        title: 'Profile saved',
        description: 'Your operational profile has been updated.',
        tone: 'success',
      });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  }

  const currentRoleDef = roles.find((item) => item.key === user?.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Access"
        description="Manage your operational profile details and review your assigned workspace permissions."
      />

      {loading ? (
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ) : error || !profile ? (
        <ErrorState
          title="Unable to load profile"
          description={error ?? 'Profile could not be retrieved.'}
          action={
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadProfile()}
            >
              Retry
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Operational Profile</CardTitle>
              <CardDescription>
                Role assignments and account status can only be changed by an Admin.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
                {formError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Full Name" htmlFor="prof-name" required>
                    <Input
                      id="prof-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={saving}
                    />
                  </FormField>

                  <FormField label="Work Email" htmlFor="prof-email">
                    <Input id="prof-email" value={profile.email} disabled />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Job Title" htmlFor="prof-title">
                    <Input
                      id="prof-title"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g., Senior Line Producer"
                      disabled={saving}
                    />
                  </FormField>

                  <FormField label="Department" htmlFor="prof-dept">
                    <Input
                      id="prof-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g., Commercial Unit"
                      disabled={saving}
                    />
                  </FormField>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={saving}
                    iconLeft={<Check className="h-3.5 w-3.5" />}
                  >
                    Save Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-5">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck
                      className="h-4 w-4 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    Assigned Role
                  </CardTitle>
                  <Badge tone="info">{profile.roleLabel}</Badge>
                </div>
                <CardDescription>
                  {currentRoleDef?.description ?? 'Enforced server-side across all API endpoints.'}
                </CardDescription>
              </CardHeader>
              {currentRoleDef ? (
                <CardContent>
                  <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                    {currentRoleDef.capabilities.map((cap) => (
                      <li key={cap}>• {cap}</li>
                    ))}
                  </ul>
                </CardContent>
              ) : null}
            </Card>

            {user?.role === 'ADMIN' ? (
              <Card>
                <CardHeader>
                  <CardTitle>Administrator Controls</CardTitle>
                  <CardDescription>
                    Manage team roles, account activation, and new member onboarding.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href="/team"
                    className="inline-flex h-9 items-center rounded-[8px] bg-[var(--accent-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                  >
                    Open Team Access Directory
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <AccessDeniedState
                title="Admin Access Required"
                description="Creating accounts, changing roles, and activating or deactivating studio users are restricted to Administrators."
                action={
                  <Link
                    href="/team"
                    className="inline-flex h-8 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    View Studio Directory
                  </Link>
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
