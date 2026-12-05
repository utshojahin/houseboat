import { UnauthorizedException } from '@nestjs/common';
import { AIJobStatus } from '@prisma/client';
import {
  BriefExtractionError,
  type BriefExtractionService,
} from '../ai/brief/brief-extraction.service';
import { VALID_EXTRACTION_FIXTURE } from '../ai/brief/__fixtures__/synthetic-briefs';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import { AutomationService } from './automation.service';
import type { N8nWebhookClient } from './n8n-webhook.client';

const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const JOB_ID = '66666666-6666-4666-8666-666666666601';

const managerActor: AuthenticatedUser = {
  id: MANAGER_ID,
  name: 'Maya Lin',
  email: 'producer@houseboat.example',
  role: Role.MANAGER,
  roleLabel: 'Manager / Producer',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

describe('AutomationService', () => {
  let service: AutomationService;
  let prisma: {
    aIJob: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    aISuggestion: { findFirst: jest.Mock; create: jest.Mock };
    activityLog: { create: jest.Mock };
  };
  let n8nClient: jest.Mocked<N8nWebhookClient>;
  let briefExtraction: { extract: jest.Mock };

  beforeEach(() => {
    process.env.N8N_WEBHOOK_SECRET = 'unit-test-webhook-secret';
    prisma = {
      aIJob: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      aISuggestion: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'suggestion-1' }),
      },
      activityLog: { create: jest.fn().mockResolvedValue({}) },
    };
    n8nClient = {
      dispatchBriefJob: jest.fn(),
    };
    briefExtraction = {
      extract: jest.fn().mockResolvedValue({
        extraction: VALID_EXTRACTION_FIXTURE,
        attempts: 1,
      }),
    };

    service = new AutomationService(
      prisma as unknown as PrismaService,
      n8nClient,
      briefExtraction as unknown as BriefExtractionService,
    );
  });

  it('returns existing job without dispatching again on duplicate idempotencyKey', async () => {
    prisma.aIJob.findUnique.mockResolvedValue({
      id: JOB_ID,
      idempotencyKey: 'dup-key-1234',
      status: AIJobStatus.PROCESSING,
    });

    const result = await service.submitBriefJob(
      {
        sourceName: 'synthetic-brief.pdf',
        briefText: 'Synthetic brief text with sufficient length for validation.',
        idempotencyKey: 'dup-key-1234',
      },
      managerActor,
    );

    expect(result.duplicate).toBe(true);
    expect(prisma.aIJob.create).not.toHaveBeenCalled();
    expect(n8nClient.dispatchBriefJob).not.toHaveBeenCalled();
    expect(briefExtraction.extract).not.toHaveBeenCalled();
  });

  it('marks job PROCESSING when webhook dispatch succeeds', async () => {
    prisma.aIJob.findUnique.mockResolvedValue(null);
    prisma.aIJob.create.mockResolvedValue({
      id: JOB_ID,
      sourceName: 'synthetic-brief.pdf',
      idempotencyKey: 'new-key-1234',
      status: AIJobStatus.PENDING,
    });
    n8nClient.dispatchBriefJob.mockResolvedValue({
      dispatched: true,
      attempts: 1,
      statusCode: 200,
    });
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.PROCESSING,
    });

    const result = await service.submitBriefJob(
      {
        sourceName: 'synthetic-brief.pdf',
        briefText: 'Synthetic brief text with sufficient length for validation.',
        idempotencyKey: 'new-key-1234',
      },
      managerActor,
    );

    expect(result.duplicate).toBe(false);
    expect(result.job.status).toBe(AIJobStatus.PROCESSING);
    expect(briefExtraction.extract).not.toHaveBeenCalled();
  });

  it('marks job FAILED with safe errorMessage when webhook dispatch fails', async () => {
    prisma.aIJob.findUnique.mockResolvedValue(null);
    prisma.aIJob.create.mockResolvedValue({
      id: JOB_ID,
      sourceName: 'synthetic-brief.pdf',
      idempotencyKey: 'fail-key-1234',
      status: AIJobStatus.PENDING,
    });
    n8nClient.dispatchBriefJob.mockResolvedValue({
      dispatched: false,
      attempts: 3,
      errorMessage: 'n8n webhook returned HTTP 503',
    });
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.FAILED,
      errorMessage: 'n8n webhook returned HTTP 503',
    });

    const result = await service.submitBriefJob(
      {
        sourceName: 'synthetic-brief.pdf',
        briefText: 'Synthetic brief text with sufficient length for validation.',
        idempotencyKey: 'fail-key-1234',
      },
      managerActor,
    );

    expect(result.job.status).toBe(AIJobStatus.FAILED);
    expect(result.job.errorMessage).toContain('HTTP 503');
    expect(briefExtraction.extract).not.toHaveBeenCalled();
  });

  it('processes the brief inline through the AI provider when n8n dispatch is disabled', async () => {
    prisma.aIJob.findUnique.mockResolvedValue(null);
    prisma.aIJob.create.mockResolvedValue({
      id: JOB_ID,
      submittedById: MANAGER_ID,
      sourceName: 'synthetic-brief.pdf',
      idempotencyKey: 'inline-key-1234',
      status: AIJobStatus.PENDING,
    });
    n8nClient.dispatchBriefJob.mockResolvedValue({
      dispatched: false,
      attempts: 0,
    });
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.COMPLETED,
    });

    const result = await service.submitBriefJob(
      {
        sourceName: 'synthetic-brief.pdf',
        briefText: 'Synthetic brief text with sufficient length for validation.',
        idempotencyKey: 'inline-key-1234',
      },
      managerActor,
    );

    expect(result.job.status).toBe(AIJobStatus.COMPLETED);
    expect(briefExtraction.extract).toHaveBeenCalledTimes(1);
    expect(prisma.aISuggestion.create).toHaveBeenCalledTimes(1);
    const suggestionData = prisma.aISuggestion.create.mock.calls[0]?.[0]?.data;
    expect(suggestionData.aiJobId).toBe(JOB_ID);
    expect(suggestionData.reviewStatus).toBe('PENDING');
  });

  it('marks the job FAILED with a safe message when inline extraction fails', async () => {
    prisma.aIJob.findUnique.mockResolvedValue(null);
    prisma.aIJob.create.mockResolvedValue({
      id: JOB_ID,
      submittedById: MANAGER_ID,
      sourceName: 'synthetic-brief.pdf',
      idempotencyKey: 'inline-fail-key',
      status: AIJobStatus.PENDING,
    });
    n8nClient.dispatchBriefJob.mockResolvedValue({
      dispatched: false,
      attempts: 0,
    });
    briefExtraction.extract.mockRejectedValue(
      new BriefExtractionError(
        'INVALID_OUTPUT',
        'The AI provider returned an invalid response that could not be used.',
      ),
    );
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.FAILED,
      errorMessage:
        'The AI provider returned an invalid response that could not be used.',
    });

    const result = await service.submitBriefJob(
      {
        sourceName: 'synthetic-brief.pdf',
        briefText: 'Synthetic brief text with sufficient length for validation.',
        idempotencyKey: 'inline-fail-key',
      },
      managerActor,
    );

    expect(result.job.status).toBe(AIJobStatus.FAILED);
    expect(prisma.aISuggestion.create).not.toHaveBeenCalled();
    expect(result.job.errorMessage).toContain('invalid response');
  });

  it('rejects callbacks with missing or invalid webhook secret', async () => {
    await expect(
      service.handleCallback(
        { jobId: JOB_ID, status: AIJobStatus.COMPLETED },
        undefined,
      ),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      service.handleCallback(
        { jobId: JOB_ID, status: AIJobStatus.COMPLETED },
        'wrong-secret',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('updates job status on authenticated callback', async () => {
    prisma.aIJob.findUnique.mockResolvedValue({
      id: JOB_ID,
      submittedById: MANAGER_ID,
      status: AIJobStatus.PROCESSING,
    });
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.COMPLETED,
    });

    const res = await service.handleCallback(
      {
        jobId: JOB_ID,
        status: AIJobStatus.COMPLETED,
        extractedData: { title: 'Synthetic Launch Spot' },
      },
      'unit-test-webhook-secret',
    );

    expect(res.job.status).toBe(AIJobStatus.COMPLETED);
    expect(prisma.aISuggestion.create).not.toHaveBeenCalled();
    expect(prisma.activityLog.create).toHaveBeenCalled();
  });

  it('persists a strictly validated suggestion from a workflow callback', async () => {
    prisma.aIJob.findUnique.mockResolvedValue({
      id: JOB_ID,
      submittedById: MANAGER_ID,
      status: AIJobStatus.PROCESSING,
    });
    prisma.aIJob.update.mockResolvedValue({
      id: JOB_ID,
      status: AIJobStatus.COMPLETED,
    });

    await service.handleCallback(
      {
        jobId: JOB_ID,
        status: AIJobStatus.COMPLETED,
        extractedData: VALID_EXTRACTION_FIXTURE,
      },
      'unit-test-webhook-secret',
    );

    expect(prisma.aISuggestion.create).toHaveBeenCalledTimes(1);
  });
});
