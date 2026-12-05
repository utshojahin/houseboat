import { Logger, Module } from '@nestjs/common';
import { loadEnvironment } from '../config/env.config';
import { BriefExtractionService } from './brief/brief-extraction.service';
import { LLM_PROVIDER, type LlmProvider } from './llm/llm-provider';
import { OpenAiCompatibleLlmProvider } from './llm/openai-compatible-llm.provider';
import { SyntheticLlmProvider } from './llm/synthetic-llm.provider';

const logger = new Logger('AiModule');

/**
 * Selects the LLM provider from configuration. When no API key is configured
 * (or LLM_PROVIDER=synthetic) the deterministic offline provider is used so
 * development and tests never require paid API access or network calls.
 */
function createLlmProvider(): LlmProvider {
  const env = loadEnvironment();
  if (env.llmProvider === 'openai' && env.llmApiKey) {
    logger.log(`Using ${env.llmProvider} LLM provider (${env.llmModel}).`);
    return new OpenAiCompatibleLlmProvider();
  }
  logger.log('Using offline synthetic LLM provider (no LLM_API_KEY configured).');
  return new SyntheticLlmProvider();
}

@Module({
  providers: [
    {
      provide: LLM_PROVIDER,
      useFactory: createLlmProvider,
    },
    BriefExtractionService,
  ],
  exports: [BriefExtractionService, LLM_PROVIDER],
})
export class AiModule {}
