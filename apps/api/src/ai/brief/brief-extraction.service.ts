import { Inject, Injectable, Logger } from '@nestjs/common';
import { loadEnvironment } from '../../config/env.config';
import {
  BRIEF_EXTRACTION_SYSTEM_PROMPT,
  buildBriefUserPrompt,
} from './brief-prompt';
import {
  parseLooseJson,
  validateBriefExtraction,
  type BriefExtraction,
} from './brief-extraction.schema';
import { LLM_PROVIDER, type LlmProvider } from '../llm/llm-provider';

export type BriefExtractionFailureCode =
  | 'INPUT_TOO_LARGE'
  | 'PROVIDER_UNAVAILABLE'
  | 'INVALID_OUTPUT';

/** Typed failure carrying a client-safe message (no stack traces or output). */
export class BriefExtractionError extends Error {
  readonly code: BriefExtractionFailureCode;
  readonly safeMessage: string;

  constructor(code: BriefExtractionFailureCode, safeMessage: string) {
    super(safeMessage);
    this.name = 'BriefExtractionError';
    this.code = code;
    this.safeMessage = safeMessage;
  }
}

export interface BriefExtractionResult {
  extraction: BriefExtraction;
  attempts: number;
}

const MAX_OUTPUT_TOKENS = 2000;
const MAX_ATTEMPTS = 2;

/**
 * Turns an untrusted synthetic client brief into validated structured data.
 *
 * Guarantees:
 * - Input size is bounded before any provider call.
 * - Model output is always parsed and schema-validated; malformed output is
 *   retried a bounded number of times and then rejected safely.
 * - Provider failures surface as a typed, client-safe error. No business
 *   records are created here.
 */
@Injectable()
export class BriefExtractionService {
  private readonly logger = new Logger(BriefExtractionService.name);

  constructor(@Inject(LLM_PROVIDER) private readonly provider: LlmProvider) {}

  async extract(input: {
    sourceName: string;
    briefText: string;
  }): Promise<BriefExtractionResult> {
    const env = loadEnvironment();
    if (input.briefText.length > env.aiMaxBriefChars) {
      throw new BriefExtractionError(
        'INPUT_TOO_LARGE',
        `Brief exceeds the ${env.aiMaxBriefChars} character processing limit.`,
      );
    }

    let lastErrors: string[] = [];

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let raw: string;
      try {
        const response = await this.provider.generateJson({
          systemPrompt: BRIEF_EXTRACTION_SYSTEM_PROMPT,
          userPrompt: buildBriefUserPrompt(input),
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        });
        raw = response.raw;
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'unknown error';
        this.logger.warn(
          `Brief extraction provider failure (${this.provider.name}, attempt ${attempt}): ${detail}`,
        );
        if (attempt < MAX_ATTEMPTS) {
          continue;
        }
        throw new BriefExtractionError(
          'PROVIDER_UNAVAILABLE',
          'The AI provider is currently unavailable. Please try again later.',
        );
      }

      const parsed = parseLooseJson(raw);
      if (!parsed.ok) {
        lastErrors = [parsed.error];
        continue;
      }

      const validation = validateBriefExtraction(parsed.value);
      if (validation.ok) {
        return { extraction: validation.value, attempts: attempt };
      }
      lastErrors = validation.errors;
    }

    this.logger.warn(
      `Brief extraction rejected malformed output (${this.provider.name}): ${lastErrors.join('; ')}`,
    );
    throw new BriefExtractionError(
      'INVALID_OUTPUT',
      'The AI provider returned an invalid response that could not be used.',
    );
  }
}
