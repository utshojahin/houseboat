'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const routeLabels: Record<string, string> = {
  projects: 'Projects',
  tasks: 'Tasks',
  team: 'Team & Access',
  profile: 'Profile & Access',
  'ai-briefs': 'AI Brief Review',
  'design-system': 'Design System',
};

function formatSegment(segment: string, previousSegment?: string): string {
  if (routeLabels[segment]) return routeLabels[segment];
  if (UUID_PATTERN.test(segment)) {
    return previousSegment === 'projects' ? 'Production Detail' : 'Detail';
  }
  return segment;
}

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) {
    return (
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
        <span className="font-medium text-[var(--ink-muted)]">Operations</span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
        <span className="font-medium text-[var(--ink-primary)]" aria-current="page">
          Dashboard
        </span>
      </nav>
    );
  }

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
      <Link
        href="/"
        className="font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
      >
        Operations
      </Link>
      {segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join('/')}`;
        const label = formatSegment(segment, segments[index - 1]);
        const isLast = index === segments.length - 1;

        return (
          <span key={href} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            {isLast ? (
              <span className="font-medium text-[var(--ink-primary)]" aria-current="page">
                {label}
              </span>
            ) : (
              <Link
                href={href}
                className="font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
