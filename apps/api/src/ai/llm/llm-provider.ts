/**
 * Provider-agnostic LLM boundary.
 *
 * The rest of the application only depends on this interface, so the concrete
 * provider (OpenAI-compatible HTTP endpoint or an offline synthetic generator)
 * can be swapped without touching business logic. Model output is always
 * treated as untrusted text by callers.
 */
export interface LlmJsonRequest {
  /** Hardening instructions that must not be overridden by document content. */
  systemPrompt: string;
  /** Untrusted user/document content, clearly delimited by the caller. */
  userPrompt: string;
  maxOutputTokens: number;
}

export interface LlmJsonResponse {
  /** Raw text returned by the model. Callers must parse and validate it. */
  raw: string;
}

export interface LlmProvider {
  /** Human-readable provider identifier used for logging and diagnostics. */
  readonly name: string;
  /** Produce a JSON-formatted completion. Must not parse or trust the output. */
  generateJson(request: LlmJsonRequest): Promise<LlmJsonResponse>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');
