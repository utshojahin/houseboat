import { Injectable } from '@nestjs/common';
import { PriorityLevel } from '@prisma/client';
import { readBriefFromPrompt } from '../brief/brief-prompt';
import type {
  LlmJsonRequest,
  LlmJsonResponse,
  LlmProvider,
} from './llm-provider';

/**
 * Deterministic, offline provider used for local development and automated
 * tests when no external LLM credentials are configured. It performs simple
 * heuristics over the brief text and always returns a schema-valid JSON string,
 * so the full pipeline can be exercised without network access or paid APIs.
 */
@Injectable()
export class SyntheticLlmProvider implements LlmProvider {
  readonly name = 'synthetic';

  async generateJson(request: LlmJsonRequest): Promise<LlmJsonResponse> {
    const briefText = readBriefFromPrompt(request.userPrompt);
    return { raw: JSON.stringify(buildSyntheticExtraction(briefText)) };
  }
}

const BULLET_PATTERN = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;
const RISK_KEYWORDS = ['risk', 'concern', 'uncertain', 'dependency', 'blocker'];
const DELIVERABLE_KEYWORDS = [
  'deliver',
  'cutdown',
  'spot',
  'trailer',
  'master',
  'teaser',
  'export',
  'version',
];
const REQUIREMENT_KEYWORDS = ['must', 'require', 'need', 'compliance', 'clearance'];

function buildSyntheticExtraction(briefText: string): Record<string, unknown> {
  const lines = briefText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const heading = lines[0] ?? 'Untitled Client Brief';
  const projectTitle = truncate(heading.replace(/^#+\s*/, ''), 120) || 'Untitled Client Brief';

  const bulletLines = lines
    .map((line) => BULLET_PATTERN.exec(line)?.[1]?.trim())
    .filter((value): value is string => Boolean(value));

  const objectives: string[] = [];
  const deliverables: string[] = [];
  const clientRequirements: string[] = [];
  const risks: string[] = [];

  const candidateItems = bulletLines.length > 0 ? bulletLines : lines.slice(1);
  for (const item of candidateItems) {
    const lower = item.toLowerCase();
    if (RISK_KEYWORDS.some((keyword) => lower.includes(keyword))) {
      risks.push(truncate(item, 300));
    } else if (DELIVERABLE_KEYWORDS.some((keyword) => lower.includes(keyword))) {
      deliverables.push(truncate(item, 300));
    } else if (REQUIREMENT_KEYWORDS.some((keyword) => lower.includes(keyword))) {
      clientRequirements.push(truncate(item, 300));
    } else {
      objectives.push(truncate(item, 300));
    }
  }

  const summarySource = lines.slice(1).join(' ');
  const summary = truncate(
    summarySource.length > 0 ? summarySource : heading,
    600,
  );

  return {
    projectTitle,
    summary: summary.length >= 10 ? summary : `${projectTitle} — synthetic summary for review.`,
    clientRequirements: clientRequirements.slice(0, 10),
    objectives: objectives.slice(0, 10),
    deliverables: deliverables.slice(0, 10),
    proposedMilestones: [
      { title: 'Pre-production alignment' },
      { title: 'Principal production' },
      { title: 'Post-production and delivery' },
    ],
    draftTasks: [
      {
        title: `Confirm scope for ${projectTitle}`,
        priority: PriorityLevel.MEDIUM,
        estimatedDays: 2,
      },
      {
        title: 'Prepare production schedule and crew call sheet',
        priority: PriorityLevel.MEDIUM,
        estimatedDays: 3,
      },
    ],
    assumptions: [
      'Brief is synthetic and contains no confidential company data.',
    ],
    risks: risks.slice(0, 10),
    priority: PriorityLevel.MEDIUM,
  };
}

function truncate(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}
