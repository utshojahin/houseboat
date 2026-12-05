import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { PriorityLevel } from '@prisma/client';
import { BriefExtractionDto } from './brief-extraction.dto';

/** Canonical, fully-typed extraction produced only after schema validation. */
export interface BriefExtraction {
  projectTitle: string;
  summary: string;
  clientRequirements: string[];
  objectives: string[];
  deliverables: string[];
  proposedMilestones: Array<{
    title: string;
    description?: string;
    dueDate?: string;
  }>;
  draftTasks: Array<{
    title: string;
    description?: string;
    priority?: PriorityLevel;
    estimatedDays?: number;
  }>;
  assumptions: string[];
  risks: string[];
  priority: PriorityLevel;
}

export type BriefExtractionValidation =
  | { ok: true; value: BriefExtraction }
  | { ok: false; errors: string[] };

/**
 * Parse untrusted model text into JSON. Code fences and surrounding prose are
 * tolerated, but anything that is not a single JSON object is rejected.
 */
export function parseLooseJson(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const withoutFences = raw
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const start = withoutFences.indexOf('{');
  const end = withoutFences.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return { ok: false, error: 'Model output did not contain a JSON object.' };
  }

  try {
    return { ok: true, value: JSON.parse(withoutFences.slice(start, end + 1)) };
  } catch {
    return { ok: false, error: 'Model output was not valid JSON.' };
  }
}

/** Strictly validate untrusted JSON against the brief extraction schema. */
export function validateBriefExtraction(raw: unknown): BriefExtractionValidation {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ['Output is not a JSON object.'] };
  }

  const dto = plainToInstance(BriefExtractionDto, raw);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: false,
  });

  if (errors.length > 0) {
    return { ok: false, errors: flattenValidationErrors(errors) };
  }

  return { ok: true, value: normalizeExtraction(dto) };
}

function normalizeExtraction(dto: BriefExtractionDto): BriefExtraction {
  return {
    projectTitle: dto.projectTitle.trim(),
    summary: dto.summary.trim(),
    clientRequirements: cleanList(dto.clientRequirements),
    objectives: cleanList(dto.objectives),
    deliverables: cleanList(dto.deliverables),
    proposedMilestones: dto.proposedMilestones.map((milestone) => ({
      title: milestone.title.trim(),
      ...(milestone.description ? { description: milestone.description.trim() } : {}),
      ...(milestone.dueDate ? { dueDate: milestone.dueDate } : {}),
    })),
    draftTasks: dto.draftTasks.map((task) => ({
      title: task.title.trim(),
      ...(task.description ? { description: task.description.trim() } : {}),
      ...(task.priority ? { priority: task.priority } : {}),
      ...(task.estimatedDays !== undefined ? { estimatedDays: task.estimatedDays } : {}),
    })),
    assumptions: cleanList(dto.assumptions),
    risks: cleanList(dto.risks),
    priority: dto.priority,
  };
}

function cleanList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter((value) => value.length > 0);
}

function flattenValidationErrors(errors: ValidationError[], prefix = ''): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    if (error.constraints) {
      messages.push(`${path}: ${Object.values(error.constraints).join(', ')}`);
    }
    if (error.children && error.children.length > 0) {
      messages.push(...flattenValidationErrors(error.children, path));
    }
  }
  return messages;
}
