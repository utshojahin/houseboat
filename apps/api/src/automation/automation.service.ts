import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AIJobStatus, AIReviewStatus, Prisma } from '@prisma/client';
import { createHash, timingSafeEqual } from 'node:crypto';
import { BriefExtractionService, BriefExtractionError } from '../ai/brief/brief-extraction.service';
import {
  validateBriefExtraction,
  type BriefExtraction,
} from '../ai/brief/brief-extraction.schema';
import type { AuthenticatedUser } from '../auth/roles.config';
import { correlationSuffix, getRequestId } from '../common/context/request-context';
import { loadEnvironment } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';
import type { BriefJobCallbackDto } from './dto/brief-job-callback.dto';
import type { SubmitBriefJobDto } from './dto/submit-brief-job.dto';
import { N8N_CLIENT, type N8nWebhookClient } from './n8n-webhook.client';

const SUBMITTER_SELECT = {
  submittedBy: { select: { id: true, name: true, email: true } },
} as const;

@Injectable()
export class AutomationService {
  private readonly logger = new Logger(AutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(N8N_CLIENT) private readonly n8nClient: N8nWebhookClient,
    private readonly briefExtraction: BriefExtractionService,
  ) {}

  async listBriefJobs() {
    const items = await this.prisma.aIJob.findMany({
      orderBy: [{ createdAt: 'desc' }],
      take: 25,
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
        suggestions: {
          select: {
            id: true,
            reviewStatus: true,
            reviewedAt: true,
          },
        },
      },
    });
    return { items };
  }

  async getBriefJob(id: string) {
    const job = await this.prisma.aIJob.findUnique({
      where: { id },
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
        suggestions: true,
      },
    });
    if (!job) {
      throw new NotFoundException('AI job not found.');
    }
    return { job };
  }

  async submitBriefJob(dto: SubmitBriefJobDto, actor: AuthenticatedUser) {
    const idempotencyKey =
      dto.idempotencyKey ?? this.deriveIdempotencyKey(actor.id, dto.sourceName, dto.briefText);

    const existing = await this.prisma.aIJob.findUnique({
      where: { idempotencyKey },
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (existing) {
      this.logger.log(
        `Duplicate brief job submission for key ${idempotencyKey} (existing job ${existing.id})${correlationSuffix()}`,
      );
      return {
        job: existing,
        duplicate: true,
      };
    }

    const created = await this.prisma.aIJob.create({
      data: {
        submittedById: actor.id,
        sourceName: dto.sourceName,
        idempotencyKey,
        correlationId: getRequestId() ?? null,
        status: AIJobStatus.PENDING,
      },
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
      },
    });

    this.logger.log(
      `Accepted brief job ${created.id} (source="${created.sourceName}", actor=${actor.id})${correlationSuffix()}`,
    );

    await this.recordActivity(actor.id, created.id, 'AI_JOB_SUBMITTED', {
      sourceName: created.sourceName,
      idempotencyKey,
    });

    const dispatch = await this.n8nClient.dispatchBriefJob({
      jobId: created.id,
      idempotencyKey,
      sourceName: dto.sourceName,
      briefText: dto.briefText,
      submittedById: actor.id,
    });

    let finalJob = created;
    if (dispatch.dispatched) {
      this.logger.log(`Dispatched brief job ${created.id} to n8n${correlationSuffix()}`);
      finalJob = await this.prisma.aIJob.update({
        where: { id: created.id },
        data: { status: AIJobStatus.PROCESSING },
        include: SUBMITTER_SELECT,
      });
    } else if (dispatch.errorMessage) {
      this.logger.warn(
        `n8n dispatch failed for brief job ${created.id}: ${dispatch.errorMessage}${correlationSuffix()}`,
      );
      finalJob = await this.prisma.aIJob.update({
        where: { id: created.id },
        data: {
          status: AIJobStatus.FAILED,
          errorMessage: dispatch.errorMessage,
        },
        include: SUBMITTER_SELECT,
      });
    } else {
      // n8n dispatch is disabled: process the brief inline through the AI
      // provider abstraction so the feature works offline without n8n.
      finalJob = await this.processBriefLocally(created, dto);
    }

    return {
      job: finalJob,
      duplicate: false,
      dispatch,
    };
  }

  async handleCallback(
    dto: BriefJobCallbackDto,
    providedSecret: string | undefined,
  ) {
    this.assertValidWebhookSecret(providedSecret);

    const existing = await this.prisma.aIJob.findUnique({
      where: { id: dto.jobId },
    });
    if (!existing) {
      throw new NotFoundException('AI job not found.');
    }

    this.logger.log(
      `Received brief job callback for ${dto.jobId} (status=${dto.status})${correlationSuffix()}`,
    );

    const sanitizedExtractedData =
      dto.extractedData !== undefined
        ? this.sanitizeExtractedData(dto.extractedData)
        : undefined;

    const updated = await this.prisma.aIJob.update({
      where: { id: dto.jobId },
      data: {
        status: dto.status,
        ...(sanitizedExtractedData !== undefined
          ? { extractedData: sanitizedExtractedData as Prisma.InputJsonValue }
          : {}),
        errorMessage:
          dto.status === AIJobStatus.FAILED
            ? (dto.errorMessage ?? 'Workflow execution failed.')
            : null,
      },
    });

    await this.recordActivity(existing.submittedById, updated.id, 'AI_JOB_CALLBACK', {
      status: updated.status,
    });

    if (
      dto.status === AIJobStatus.COMPLETED &&
      sanitizedExtractedData !== undefined
    ) {
      await this.persistCallbackSuggestion(dto.jobId, sanitizedExtractedData);
    }

    return { job: updated };
  }

  /**
   * Accepts structured data produced by an external workflow (n8n + LLM),
   * but only after strict server-side schema validation. Malformed payloads are
   * discarded with a warning rather than trusted or executed.
   */
  private async persistCallbackSuggestion(
    jobId: string,
    extractedData: Record<string, unknown>,
  ): Promise<void> {
    const validation = validateBriefExtraction(extractedData);
    if (!validation.ok) {
      this.logger.warn(
        `Discarded malformed callback extraction for AI job ${jobId}: ${validation.errors.join('; ')}`,
      );
      return;
    }

    const existingSuggestion = await this.prisma.aISuggestion.findFirst({
      where: { aiJobId: jobId },
      select: { id: true },
    });
    if (existingSuggestion) {
      return;
    }

    const payload = this.buildSuggestionPayload(
      validation.value,
      undefined,
    );
    const suggestion = await this.prisma.aISuggestion.create({
      data: {
        aiJobId: jobId,
        proposedProject: payload.proposedProject as Prisma.InputJsonValue,
        proposedTasks: payload.proposedTasks as Prisma.InputJsonValue,
        reviewStatus: AIReviewStatus.PENDING,
      },
    });

    const job = await this.prisma.aIJob.findUnique({
      where: { id: jobId },
      select: { submittedById: true },
    });
    this.logger.log(
      `Persisted suggestion ${suggestion.id} from workflow callback for AI job ${jobId}${correlationSuffix()}`,
    );
    await this.recordActivity(
      job?.submittedById ?? null,
      jobId,
      'AI_SUGGESTION_CREATED',
      { suggestionId: suggestion.id, origin: 'workflow_callback' },
    );
  }

  private async processBriefLocally(
    created: { id: string; submittedById: string; sourceName: string },
    dto: SubmitBriefJobDto,
  ) {
    try {
      const { extraction, attempts } = await this.briefExtraction.extract({
        sourceName: dto.sourceName,
        briefText: dto.briefText,
      });

      const payload = this.buildSuggestionPayload(extraction, dto.sourceName);
      const suggestion = await this.prisma.aISuggestion.create({
        data: {
          aiJobId: created.id,
          proposedProject: payload.proposedProject as Prisma.InputJsonValue,
          proposedTasks: payload.proposedTasks as Prisma.InputJsonValue,
          reviewStatus: AIReviewStatus.PENDING,
        },
      });

      const job = await this.prisma.aIJob.update({
        where: { id: created.id },
        data: {
          status: AIJobStatus.COMPLETED,
          extractedData: extraction as unknown as Prisma.InputJsonValue,
          errorMessage: null,
        },
        include: SUBMITTER_SELECT,
      });

      await this.recordActivity(created.submittedById, created.id, 'AI_JOB_COMPLETED', {
        attempts,
        suggestionId: suggestion.id,
        origin: 'local_processing',
      });

      this.logger.log(
        `Completed local brief processing for AI job ${created.id} (suggestion ${suggestion.id}, attempts=${attempts})${correlationSuffix()}`,
      );

      return job;
    } catch (error) {
      const isExtractionError = error instanceof BriefExtractionError;
      const safeMessage = isExtractionError
        ? error.safeMessage
        : 'AI processing failed unexpectedly.';
      this.logger.warn(
        `Local brief processing failed for AI job ${created.id}: ${isExtractionError ? error.code : 'UNKNOWN'}${correlationSuffix()}`,
      );

      const job = await this.prisma.aIJob.update({
        where: { id: created.id },
        data: {
          status: AIJobStatus.FAILED,
          errorMessage: safeMessage,
        },
        include: SUBMITTER_SELECT,
      });

      await this.recordActivity(created.submittedById, created.id, 'AI_JOB_FAILED', {
        code: isExtractionError ? error.code : 'UNKNOWN',
      });

      return job;
    }
  }

  private buildSuggestionPayload(
    extraction: BriefExtraction,
    sourceName: string | undefined,
  ): { proposedProject: Record<string, unknown>; proposedTasks: Record<string, unknown> } {
    return {
      proposedProject: {
        title: extraction.projectTitle,
        priority: extraction.priority,
        summary: extraction.summary,
        clientRequirements: extraction.clientRequirements,
        objectives: extraction.objectives,
        deliverables: extraction.deliverables,
        assumptions: extraction.assumptions,
        risks: extraction.risks,
        ...(sourceName ? { sourceName } : {}),
      },
      proposedTasks: {
        milestones: extraction.proposedMilestones,
        tasks: extraction.draftTasks,
      },
    };
  }

  private assertValidWebhookSecret(providedSecret: string | undefined): void {
    const expected = loadEnvironment().n8nWebhookSecret;
    if (!providedSecret) {
      throw new UnauthorizedException('Missing webhook secret.');
    }

    const providedBuf = Buffer.from(providedSecret);
    const expectedBuf = Buffer.from(expected);

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid webhook secret.');
    }
  }

  private sanitizeExtractedData(
    input: Record<string, unknown>,
  ): Record<string, unknown> {
    const serialized = JSON.stringify(input);
    if (serialized.length > 65536) {
      throw new BadRequestException(
        'Extracted payload exceeds maximum allowed size (64 KB).',
      );
    }

    const cleanValue = (val: unknown, depth = 0): unknown => {
      if (depth > 8) return null;
      if (Array.isArray(val)) {
        return val.map((item) => cleanValue(item, depth + 1));
      }
      if (val && typeof val === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(val)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
            continue;
          }
          out[k] = cleanValue(v, depth + 1);
        }
        return out;
      }
      return val;
    };

    return cleanValue(input) as Record<string, unknown>;
  }

  private deriveIdempotencyKey(
    actorId: string,
    sourceName: string,
    briefText: string,
  ): string {
    return createHash('sha256')
      .update(`${actorId}:${sourceName}:${briefText}`)
      .digest('hex');
  }

  private async recordActivity(
    actorId: string | null,
    jobId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    // Attach the request correlation id so every AI-related activity record can
    // be traced back to the originating request (and, for callbacks, stitched
    // together by the caller via the x-request-id header).
    const correlationId = getRequestId();
    const enriched: Prisma.InputJsonValue =
      correlationId && typeof metadata === 'object' && metadata !== null && !Array.isArray(metadata)
        ? { ...(metadata as Record<string, unknown>), correlationId }
        : metadata;

    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType: 'AIJob',
        entityId: jobId,
        action,
        metadata: enriched,
      },
    });
  }
}
