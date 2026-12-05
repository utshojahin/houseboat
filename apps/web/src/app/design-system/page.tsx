'use client';

import { useState } from 'react';
import { Bell, Check, Layers, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  MetricCardSkeleton,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { cn } from '@/lib/cn';

type PreviewState = 'populated' | 'loading' | 'empty' | 'error';

const colorTokens = [
  { name: 'Canvas', cssVar: '--bg-canvas', hex: '#FAF9F6' },
  { name: 'Surface', cssVar: '--bg-surface', hex: '#FFFFFF' },
  { name: 'Subtle', cssVar: '--bg-subtle', hex: '#F4F2ED' },
  { name: 'Ink Primary', cssVar: '--ink-primary', hex: '#14171A' },
  { name: 'Accent Primary', cssVar: '--accent-primary', hex: '#0F5C6E' },
  { name: 'Accent Soft', cssVar: '--accent-soft', hex: '#EBF4F6' },
];

export default function DesignSystemPage() {
  const { pushToast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewState, setPreviewState] = useState<PreviewState>('populated');
  const [sampleTitle, setSampleTitle] = useState('Coastal Grid Documentary — Ep. 02');
  const [sampleStage, setSampleStage] = useState('Post-Production');
  const [sampleNotes, setSampleNotes] = useState(
    'Deliver final audio stems and archival broadcast QC sheet.',
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Design System"
        description="Light-first visual tokens, reusable primitives, and accessible interaction states for HouseBoat."
      />

      {/* Tokens & Typography */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Color & Surface Tokens</CardTitle>
            <CardDescription>Warm off-white canvas, crisp surfaces, and ocean-teal accent</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {colorTokens.map((token) => (
              <div
                key={token.name}
                className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
              >
                <div
                  className="h-10 w-full rounded-[6px] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: `var(${token.cssVar})` }}
                />
                <p className="mt-2 text-xs font-medium text-[var(--ink-primary)]">{token.name}</p>
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">{token.hex}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Typography & Badges</CardTitle>
            <CardDescription>Single sans-serif hierarchy and semantic status badges</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
              <p className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                Display Heading (24px / 600)
              </p>
              <p className="text-base font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                Section Heading (16px / 600)
              </p>
              <p className="text-sm text-[var(--ink-secondary)]">
                Body text (14px / 400) optimized for readable production schedules and tables.
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Muted caption (12px) · Tabular numbers: <span className="tabular-nums">2026-12-05</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral" dot>
                Pre-Production
              </Badge>
              <Badge tone="info" dot>
                In Production
              </Badge>
              <Badge tone="success" dot>
                Approved
              </Badge>
              <Badge tone="warning" dot>
                Pending Review
              </Badge>
              <Badge tone="danger" dot>
                Overdue
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Buttons, Dialog & Toasts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Buttons & Interactive Overlays</CardTitle>
            <CardDescription>All variants, sizes, accessible focus states, modal dialog, and toasts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" loading>
                Saving
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Layers className="h-3.5 w-3.5" />}
                onClick={() => setDialogOpen(true)}
              >
                Open Modal Dialog
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Bell className="h-3.5 w-3.5" />}
                onClick={() =>
                  pushToast({
                    title: 'Milestone updated',
                    description: 'Coastal Grid Documentary marked ready for mix review.',
                    tone: 'success',
                  })
                }
              >
                Success Toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  pushToast({
                    title: 'Brief queued',
                    description: 'Draft proposal awaits producer approval.',
                    tone: 'info',
                  })
                }
              >
                Info Toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  pushToast({
                    title: 'Upload warning',
                    description: 'Check file size limit before submitting.',
                    tone: 'warning',
                  })
                }
              >
                Warning Toast
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Form Controls</CardTitle>
            <CardDescription>Calm, grouped inputs with labels, hints, and error states</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Production Title" htmlFor="ds-title" required>
                <Input
                  id="ds-title"
                  value={sampleTitle}
                  onChange={(e) => setSampleTitle(e.target.value)}
                />
              </FormField>
              <FormField label="Stage" htmlFor="ds-stage">
                <Select
                  id="ds-stage"
                  value={sampleStage}
                  onChange={(e) => setSampleStage(e.target.value)}
                >
                  <option value="Pre-Production">Pre-Production</option>
                  <option value="In Production">In Production</option>
                  <option value="Post-Production">Post-Production</option>
                </Select>
              </FormField>
            </div>
            <FormField
              label="Delivery Notes"
              htmlFor="ds-notes"
              hint="Visible to assigned producers and post-production leads."
            >
              <Textarea
                id="ds-notes"
                value={sampleNotes}
                onChange={(e) => setSampleNotes(e.target.value)}
              />
            </FormField>
            <FormField
              label="Validation Error Example"
              htmlFor="ds-err"
              error="Target due date must be on or after the start date."
            >
              <Input id="ds-err" defaultValue="2026-10-01" hasError />
            </FormField>
          </CardContent>
        </Card>
      </div>

      {/* View States Matrix */}
      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Screen State Patterns</CardTitle>
            <CardDescription>
              Switch between populated, loading skeleton, empty, and error states
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2 sm:pt-0" role="group" aria-label="Preview screen state">
            {(['populated', 'loading', 'empty', 'error'] as PreviewState[]).map((state) => (
              <button
                key={state}
                type="button"
                onClick={() => setPreviewState(state)}
                aria-pressed={previewState === state}
                className={cn(
                  'rounded-[6px] border px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer',
                  previewState === state
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]',
                )}
              >
                {state}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {previewState === 'loading' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <MetricCardSkeleton />
                <MetricCardSkeleton />
              </div>
              <TableSkeleton rows={3} />
            </div>
          ) : null}

          {previewState === 'empty' ? (
            <EmptyState
              title="No archived productions yet"
              description="Completed or archived productions will appear here once moved out of active operations."
              action={
                <Button variant="secondary" size="sm" onClick={() => setPreviewState('populated')}>
                  Return to populated view
                </Button>
              }
            />
          ) : null}

          {previewState === 'error' ? (
            <ErrorState
              title="Unable to load production schedule"
              description="The simulated request timed out. Retry to restore the populated state."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => setPreviewState('populated')}
                >
                  Retry
                </Button>
              }
            />
          ) : null}

          {previewState === 'populated' ? (
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Deliverable</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Target Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">4K ProRes Master Export</TableCell>
                    <TableCell className="text-[var(--ink-secondary)]">Alex Mercer</TableCell>
                    <TableCell>
                      <Badge tone="info" dot>
                        In Review
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">2026-12-10</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Sound Mix QC Sign-off</TableCell>
                    <TableCell className="text-[var(--ink-secondary)]">Samira Patel</TableCell>
                    <TableCell>
                      <Badge tone="success" dot>
                        Approved
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">2026-12-08</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          ) : null}
        </CardContent>
        <CardFooter>
          <span className="text-xs text-[var(--ink-muted)]">
            Every Phase 02 primitive supports keyboard focus, semantic contrast, and responsive layouts.
          </span>
        </CardFooter>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Confirm Production Milestone Check"
        description="Accessible modal dialog with Escape key handling, backdrop dismissal, and focus restoration."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<Check className="h-3.5 w-3.5" />}
              onClick={() => {
                setDialogOpen(false);
                pushToast({
                  title: 'Dialog action confirmed',
                  description: 'Modal state closed cleanly and focus returned.',
                  tone: 'success',
                });
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="leading-relaxed">
          This dialog demonstrates the modal surface, subtle border elevation, and keyboard-safe
          controls used for confirmations and brief reviews in upcoming phases.
        </p>
      </Dialog>
    </div>
  );
}
