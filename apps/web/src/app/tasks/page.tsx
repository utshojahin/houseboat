'use client';

import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { PriorityBadge, TaskStatusBadge } from '@/components/operations/status-badges';
import {
  Button,
  EmptyState,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import {
  SYNTHETIC_TASKS,
  type PriorityLevel,
  type TaskStatus,
} from '@/data/synthetic-operations';

export default function TasksPage() {
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');

  const filteredTasks = useMemo(
    () =>
      SYNTHETIC_TASKS.filter((task) => {
        const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter;
        const matchesPriority = priorityFilter === 'ALL' || task.priority === priorityFilter;
        return matchesStatus && matchesPriority;
      }),
    [statusFilter, priorityFilter],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Assigned production deliverables across active shoots and post-production units."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:w-52">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TaskStatus)}
            aria-label="Filter tasks by status"
          >
            <option value="ALL">All statuses</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="In Review">In Review</option>
            <option value="Overdue">Overdue</option>
            <option value="Done">Done</option>
          </Select>
        </div>
        <div className="w-full sm:w-52">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)}
            aria-label="Filter tasks by priority"
          >
            <option value="ALL">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks match these filters"
          description="Clear one or more filters to view the rest of the synthetic production tasks."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setStatusFilter('ALL');
                setPriorityFilter('ALL');
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Task</TableHead>
                <TableHead>Production</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead className="text-right">Due Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTasks.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="font-medium text-[var(--ink-primary)]">
                    {task.title}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                        {task.projectCode}
                      </span>
                      <span className="text-xs text-[var(--ink-secondary)]">
                        {task.projectTitle}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <TaskStatusBadge status={task.status} />
                  </TableCell>
                  <TableCell>
                    <PriorityBadge priority={task.priority} />
                  </TableCell>
                  <TableCell className="text-[var(--ink-secondary)] whitespace-nowrap">
                    {task.assignee}
                  </TableCell>
                  <TableCell className="text-right text-xs font-medium text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                    {task.dueDate}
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
