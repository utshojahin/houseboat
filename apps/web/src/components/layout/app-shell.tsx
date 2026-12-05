'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  RefreshCw,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth/auth-context';
import {
  Badge,
  Button,
  ErrorState,
  MetricCardSkeleton,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { resolveRoleLabel } from '@/lib/roles';
import { Breadcrumbs } from './breadcrumbs';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const primaryNav: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/projects', label: 'Projects', icon: FolderKanban },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/team', label: 'Team', icon: Users },
  { href: '/ai-briefs', label: 'AI Briefs', icon: Sparkles },
];

const foundationNav: NavItem[] = [
  { href: '/profile', label: 'Profile & Access', icon: UserCog },
  { href: '/design-system', label: 'Design System', icon: Palette },
];

function BrandWordmark({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        'flex items-center gap-2.5 rounded-[8px] py-1 focus-visible:outline-2',
        collapsed ? 'justify-center' : '',
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold tracking-wider text-white shadow-[var(--shadow-xs)]"
      >
        HB
      </span>
      {!collapsed ? (
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
            HouseBoat
          </span>
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">
            Production Ops
          </span>
        </span>
      ) : null}
    </Link>
  );
}

function SidebarNavList({
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === '/'
            ? pathname === '/'
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors duration-150',
                collapsed ? 'justify-center px-2' : '',
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  active ? 'text-[var(--accent-primary)]' : 'text-[var(--ink-muted)]',
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {!collapsed ? <span>{item.label}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, user, roles, errorMessage, refreshSession, signOut } = useAuth();
  const { pushToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-[1280px] space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold text-white"
              >
                HB
              </span>
              <span className="text-sm font-semibold text-[var(--ink-primary)]">
                Verifying session...
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
          <TableSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (status === 'error' || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
        <div className="w-full max-w-md">
          <ErrorState
            title="Authentication service unavailable"
            description={
              errorMessage ??
              'Could not verify your session with the backend API. Confirm the API is running and try again.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => void refreshSession()}
                >
                  Retry connection
                </Button>
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-[6px] bg-[var(--accent-primary)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  Go to Sign in
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const activeRoleLabel = user.roleLabel || resolveRoleLabel(user.role, roles);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      pushToast({
        title: 'Signed out',
        description: 'Your session has been closed.',
        tone: 'info',
      });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Primary navigation"
          className={cn(
            'hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200',
            collapsed ? 'lg:w-[72px]' : 'lg:w-[248px]',
          )}
        >
          <div
            className={cn(
              'flex h-16 items-center border-b border-[var(--border-subtle)] px-4',
              collapsed ? 'justify-center' : 'justify-between',
            )}
          >
            <BrandWordmark collapsed={collapsed} />
          </div>

          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
            <div className="space-y-6">
              <div>
                {!collapsed ? (
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Workspace
                  </p>
                ) : null}
                <SidebarNavList items={primaryNav} pathname={pathname} collapsed={collapsed} />
              </div>

              <div>
                {!collapsed ? (
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Foundation
                  </p>
                ) : null}
                <SidebarNavList items={foundationNav} pathname={pathname} collapsed={collapsed} />
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={cn(
                  'flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer',
                  collapsed ? 'justify-center px-2' : '',
                )}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <>
                    <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Collapse sidebar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div
              className="fixed inset-0 bg-[#14171a]/35 backdrop-blur-[1px]"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]">
              <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
                <BrandWordmark collapsed={false} />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-[6px] p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
                <div>
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Workspace
                  </p>
                  <SidebarNavList
                    items={primaryNav}
                    pathname={pathname}
                    collapsed={false}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
                <div>
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Foundation
                  </p>
                  <SidebarNavList
                    items={foundationNav}
                    pathname={pathname}
                    collapsed={false}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
              </div>
            </aside>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <Breadcrumbs />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Badge tone="info" className="hidden md:inline-flex">
                {activeRoleLabel}
              </Badge>
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 py-1 pl-1.5 pr-3 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-semibold text-white"
                >
                  {getInitials(user.name)}
                </span>
                <span className="hidden text-xs font-medium text-[var(--ink-primary)] sm:inline">
                  {user.name}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                loading={signingOut}
                onClick={() => void handleSignOut()}
                iconLeft={<LogOut className="h-3.5 w-3.5" />}
                aria-label="Sign out"
              >
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </header>

          <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-[1280px] space-y-6">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
