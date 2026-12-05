import {
  BriefExtractionError,
  BriefExtractionService,
} from './brief-extraction.service';
import { SyntheticLlmProvider } from '../llm/synthetic-llm.provider';
import type { LlmJsonRequest, LlmJsonResponse, LlmProvider } from '../llm/llm-provider';
import {
  MALFORMED_EXTRACTION_FIXTURE,
  SYNTHETIC_BRIEFS,
  VALID_EXTRACTION_FIXTURE,
} from './__fixtures__/synthetic-briefs';

class ScriptedProvider implements LlmProvider {
  readonly name = 'scripted';
  private index = 0;

  constructor(private readonly outputs: Array<string | Error>) {}

  async generateJson(_request: LlmJsonRequest): Promise<LlmJsonResponse> {
    const next = this.outputs[this.index];
    this.index += 1;
    if (next === undefined) {
      throw new Error('ScriptedProvider ran out of outputs.');
    }
    if (next instanceof Error) {
      throw next;
    }
    return { raw: next };
  }
}

describe('BriefExtractionService', () => {
  const validJson = JSON.stringify(VALID_EXTRACTION_FIXTURE);

  afterEach(() => {
    delete process.env.AI_MAX_BRIEF_CHARS;
    delete process.env.LLM_PROVIDER;
  });

  it('returns a validated extraction for well-formed model output', async () => {
    const service = new BriefExtractionService(new ScriptedProvider([validJson]));

    const result = await service.extract({
      sourceName: 'synthetic.txt',
      briefText: 'A synthetic brief long enough to be processed by the pipeline.',
    });

    expect(result.attempts).toBe(1);
    expect(result.extraction.projectTitle).toBe(VALID_EXTRACTION_FIXTURE.projectTitle);
    expect(result.extraction.draftTasks).toHaveLength(1);
  });

  it('retries once and recovers when the first output is malformed', async () => {
    const service = new BriefExtractionService(
      new ScriptedProvider([JSON.stringify(MALFORMED_EXTRACTION_FIXTURE), validJson]),
    );

    const result = await service.extract({
      sourceName: 'synthetic.txt',
      briefText: 'A synthetic brief long enough to be processed by the pipeline.',
    });

    expect(result.attempts).toBe(2);
    expect(result.extraction.projectTitle).toBe(VALID_EXTRACTION_FIXTURE.projectTitle);
  });

  it('rejects persistently malformed output with a typed, safe error', async () => {
    const service = new BriefExtractionService(
      new ScriptedProvider([
        JSON.stringify(MALFORMED_EXTRACTION_FIXTURE),
        JSON.stringify(MALFORMED_EXTRACTION_FIXTURE),
      ]),
    );

    await expect(
      service.extract({
        sourceName: 'synthetic.txt',
        briefText: 'A synthetic brief long enough to be processed by the pipeline.',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_OUTPUT' });
  });

  it('handles provider failure without leaking internal details', async () => {
    const service = new BriefExtractionService(
      new ScriptedProvider([new Error('ECONNREFUSED 10.0.0.5:443'), new Error('timeout')]),
    );

    try {
      await service.extract({
        sourceName: 'synthetic.txt',
        briefText: 'A synthetic brief long enough to be processed by the pipeline.',
      });
      throw new Error('Expected extraction to fail.');
    } catch (error) {
      expect(error).toBeInstanceOf(BriefExtractionError);
      const typed = error as BriefExtractionError;
      expect(typed.code).toBe('PROVIDER_UNAVAILABLE');
      expect(typed.safeMessage).not.toContain('ECONNREFUSED');
      expect(typed.safeMessage).not.toContain('10.0.0.5');
    }
  });

  it('enforces the input size limit before calling the provider', async () => {
    process.env.AI_MAX_BRIEF_CHARS = '1000';
    const provider = new ScriptedProvider([validJson]);
    const service = new BriefExtractionService(provider);

    await expect(
      service.extract({
        sourceName: 'synthetic.txt',
        briefText: 'x'.repeat(1001),
      }),
    ).rejects.toMatchObject({ code: 'INPUT_TOO_LARGE' });
  });

  it('produces valid extractions from synthetic fixtures using the offline provider', async () => {
    const service = new BriefExtractionService(new SyntheticLlmProvider());

    for (const fixture of SYNTHETIC_BRIEFS) {
      const result = await service.extract({
        sourceName: fixture.sourceName,
        briefText: fixture.briefText,
      });
      expect(result.extraction.projectTitle).toContain(
        fixture.expected.projectTitleIncludes,
      );
      expect(result.extraction.objectives.length).toBeGreaterThanOrEqual(
        fixture.expected.minObjectives,
      );
    }
  });
});
