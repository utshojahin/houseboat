import { Injectable, Logger } from '@nestjs/common';
import { loadEnvironment } from '../../config/env.config';
import type {
  LlmJsonRequest,
  LlmJsonResponse,
  LlmProvider,
} from './llm-provider';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

/**
 * Provider-agnostic HTTP client for OpenAI-compatible chat completion APIs.
 * Only a base URL, key and model name are required, so approved on-prem or
 * alternative vendors can be swapped through environment variables.
 */
@Injectable()
export class OpenAiCompatibleLlmProvider implements LlmProvider {
  readonly name = 'openai-compatible';
  private readonly logger = new Logger(OpenAiCompatibleLlmProvider.name);

  async generateJson(request: LlmJsonRequest): Promise<LlmJsonResponse> {
    const env = loadEnvironment();
    if (!env.llmApiKey) {
      throw new Error('LLM_API_KEY is not configured.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.llmTimeoutMs);

    try {
      const response = await fetch(`${env.llmBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.llmApiKey}`,
        },
        body: JSON.stringify({
          model: env.llmModel,
          temperature: 0.2,
          max_tokens: request.maxOutputTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: request.systemPrompt },
            { role: 'user', content: request.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`LLM provider returned HTTP ${response.status}.`);
      }

      const payload = (await response.json()) as ChatCompletionResponse;
      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || content.trim().length === 0) {
        throw new Error('LLM provider returned an empty completion.');
      }

      return { raw: content };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown LLM provider error';
      this.logger.warn(`LLM provider call failed: ${message}`);
      throw error instanceof Error ? error : new Error(message);
    } finally {
      clearTimeout(timeout);
    }
  }
}
