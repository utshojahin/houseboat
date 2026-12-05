'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';
import { AlertCircle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';

const isDevEnvironment = process.env.NODE_ENV === 'development';

const DEV_DEMO_ACCOUNTS = [
  { email: 'admin@houseboat.example', label: 'Admin' },
  { email: 'producer@houseboat.example', label: 'Manager / Producer' },
  { email: 'member@houseboat.example', label: 'Team Member' },
];

export default function LoginPage() {
  const { signIn, status } = useAuth();
  const { pushToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError('Please enter your work email address.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
      pushToast({
        title: 'Signed in',
        description: 'Welcome back to HouseBoat Production Ops.',
        tone: 'success',
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message);
      } else {
        setFormError('Unable to reach the authentication server. Verify the API is running.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Neutral Wordmark */}
        <div className="flex flex-col items-center text-center">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] text-sm font-bold tracking-wider text-white shadow-[var(--shadow-sm)]"
          >
            HB
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            HouseBoat Production Operations
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Internal workspace for projects, tasks, assets, and brief review
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sign in to your account</CardTitle>
            <CardDescription>
              Use your assigned workspace credentials to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {formError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <FormField label="Email" htmlFor="login-email" required>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@houseboat.example"
                  leadingIcon={<Mail className="h-4 w-4" />}
                  disabled={submitting || status === 'authenticated'}
                />
              </FormField>

              <FormField label="Password" htmlFor="login-password" required>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  leadingIcon={<Lock className="h-4 w-4" />}
                  disabled={submitting || status === 'authenticated'}
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                loading={submitting || status === 'authenticated'}
              >
                {status === 'authenticated' ? 'Redirecting...' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {isDevEnvironment ? (
          <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]/35">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  Local development demo accounts
                </p>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                Select a synthetic account to pre-fill its email, then enter your local{' '}
                <code className="rounded bg-[var(--bg-surface)] px-1 py-0.5 text-[10px]">
                  DEV_SEED_PASSWORD
                </code>{' '}
                (documented in <code className="text-[10px]">docs/AUTH_AND_ROLES.md</code>).
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEV_DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => {
                      setEmail(account.email);
                      setFormError(null);
                    }}
                    className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  >
                    {account.label}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
