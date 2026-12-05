'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';

const routeLabels: Record<string, string> = {
  projects: 'Projects',
  tasks: 'Tasks',
  team: 'Team',
  'ai-briefs': 'AI Brief Review',
  'design-system': 'Design System',
};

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
        const label = routeLabels[segment] ?? segment;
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
