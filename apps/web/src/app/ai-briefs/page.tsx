import { FileText, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { BriefStatusBadge } from '@/components/operations/status-badges';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { SYNTHETIC_BRIEFS } from '@/data/synthetic-operations';

export default function AIBriefsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Brief Review"
        description="Structured brief proposals queued for producer verification before any project or task records are created."
      />

      <Card className="border-[var(--accent-border)] bg-[var(--accent-soft)]/45">
        <CardContent className="flex items-start gap-3 p-5">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Human-in-the-loop boundary (Phase 02 visual shell)
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              Automated n8n brief ingestion, schema validation, and explicit approval actions connect
              in Phases 10–12. In this phase, synthetic proposals are displayed for layout and
              hierarchy review only.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4">
        {SYNTHETIC_BRIEFS.map((brief) => (
          <Card key={brief.id}>
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>{brief.proposedTitle}</CardTitle>
                <CardDescription className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {brief.sourceName}
                  </span>
                  <span>· Submitted by {brief.submittedBy}</span>
                  <span className="tabular-nums">· {brief.submittedAt}</span>
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 pt-2 sm:pt-0">
                <Badge tone="neutral">{brief.proposedTaskCount} draft tasks</Badge>
                <BriefStatusBadge status={brief.reviewStatus} />
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{brief.summary}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
