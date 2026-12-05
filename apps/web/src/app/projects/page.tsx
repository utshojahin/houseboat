'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { PriorityBadge, ProjectStageBadge } from '@/components/operations/status-badges';
import {
  Button,
  EmptyState,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { SYNTHETIC_PROJECTS, type ProjectStage } from '@/data/synthetic-operations';

export default function ProjectsPage() {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | ProjectStage>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYNTHETIC_PROJECTS.filter((project) => {
      const matchesStage = stageFilter === 'ALL' || project.stage === stageFilter;
      const matchesQuery =
        q.length === 0 ||
        project.title.toLowerCase().includes(q) ||
        project.code.toLowerCase().includes(q) ||
        project.owner.toLowerCase().includes(q) ||
        project.clientLabel.toLowerCase().includes(q);
      return matchesStage && matchesQuery;
    });
  }, [query, stageFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Production catalog with milestone pacing, ownership, and delivery windows (synthetic preview data)."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, code, owner, or client..."
            aria-label="Search projects"
            leadingIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'ALL' | ProjectStage)}
            aria-label="Filter by production stage"
          >
            <option value="ALL">All stages</option>
            <option value="Pre-Production">Pre-Production</option>
            <option value="In Production">In Production</option>
            <option value="Post-Production">Post-Production</option>
            <option value="On Hold">On Hold</option>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching productions found"
          description="No synthetic projects matched your current search or stage filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setStageFilter('ALL');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Code</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Current Milestone</TableHead>
                <TableHead className="text-right">Due Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((project) => (
                <TableRow key={project.id}>
                  <TableCell className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                    {project.code}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-[var(--ink-primary)]">{project.title}</span>
                      <span className="text-xs text-[var(--ink-muted)]">{project.clientLabel}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <ProjectStageBadge stage={project.stage} />
                  </TableCell>
                  <TableCell>
                    <PriorityBadge priority={project.priority} />
                  </TableCell>
                  <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                    {project.owner}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--ink-secondary)]">
                    {project.milestoneLabel}
                  </TableCell>
                  <TableCell className="text-right text-xs font-medium text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                    {project.dueDate}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </div>
  );
}
