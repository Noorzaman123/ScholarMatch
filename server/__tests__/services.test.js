import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  SYSTEM_PROMPT_JSON,
  callLLM,
  callLlmJson,
  getLlmConfig,
  trimPageText,
} from '../services/llm.js';
import {
  ScholarshipExtractionSchema,
  extractScholarship,
  isValidIsoDate,
} from '../services/extractor.js';
import { cleanHtmlToText } from '../utils/html.js';

describe('llm service', () => {
  it('returns an error without calling fetch when LLM config is missing', async () => {
    const fetchSpy = vi.fn();
    const res = await callLLM(
      [{ role: 'user', content: 'Say hello' }],
      { env: {}, fetchImpl: fetchSpy }
    );

    expect(res.error).toMatch(/missing/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reads config from env and sends an OpenAI-compatible request', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      expect(url).toBe('https://api.example.com/v1/chat/completions');
      expect(init.headers.Authorization).toBe('Bearer test-key');
      const body = JSON.parse(init.body);
      expect(body.model).toBe('test-model');
      expect(body.temperature).toBe(0);

      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'test-model',
          choices: [{ message: { content: 'Hello from provider' } }],
          usage: { total_tokens: 12 },
        }),
      };
    });

    const env = {
      LLM_BASE_URL: 'https://api.example.com/v1/',
      LLM_API_KEY: 'test-key',
      LLM_MODEL: 'test-model',
    };

    expect(getLlmConfig(env)).toEqual({
      baseURL: 'https://api.example.com/v1',
      apiKey: 'test-key',
      model: 'test-model',
    });

    const res = await callLLM(
      [{ role: 'user', content: 'Hi' }],
      { env, fetchImpl: fetchMock }
    );

    expect(res.error).toBeUndefined();
    expect(res.content).toBe('Hello from provider');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('waits using Retry-After on HTTP 429 and retries once', async () => {
    const delays = [];
    let attempt = 0;

    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return {
          ok: false,
          status: 429,
          headers: { get: (h) => (h.toLowerCase() === 'retry-after' ? '2' : null) },
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: 'Recovered after 429' } }],
        }),
      };
    });

    const res = await callLLM(
      [{ role: 'user', content: 'Test retry' }],
      {
        env: {
          LLM_BASE_URL: 'https://api.example.com/v1',
          LLM_API_KEY: 'pk',
          LLM_MODEL: 'm1',
        },
        fetchImpl: fetchMock,
        sleepImpl: async (ms) => {
          delays.push(ms);
        },
      }
    );

    expect(res.content).toBe('Recovered after 429');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(delays).toEqual([2000]);
  });

  it('returns { error, status: 429 } when HTTP 429 persists after one retry', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 429,
      headers: { get: () => '1' },
    }));

    const res = await callLLM(
      [{ role: 'user', content: 'Test 429 fail' }],
      {
        env: {
          LLM_BASE_URL: 'https://api.example.com/v1',
          LLM_API_KEY: 'pk',
          LLM_MODEL: 'm1',
        },
        fetchImpl: fetchMock,
        sleepImpl: async () => {},
      }
    );

    expect(res.status).toBe(429);
    expect(res.error).toMatch(/429/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('trims long text and skips LLM call when contentHash is unchanged', async () => {
    expect(trimPageText('  hello world  ', 5)).toBe('hello');

    const fetchSpy = vi.fn();
    const schema = z.object({ title: z.string().nullable() });
    const skipped = await callLlmJson({
      text: 'Some page text',
      schema,
      contentHash: 'abc123',
      previousHash: 'abc123',
      fetchImpl: fetchSpy,
    });

    expect(skipped).toEqual({ data: null, skipped: true });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('validates JSON with zod, retries once on invalid output, and enforces system prompt', async () => {
    const schema = z.object({
      title: z.string().nullable(),
      deadline: z.string().nullable(),
      studyLevels: z.array(z.string()).nullable(),
    });

    let calls = 0;
    const fetchMock = vi.fn(async (_url, init) => {
      calls += 1;
      const body = JSON.parse(init.body);
      expect(body.messages[0]).toEqual({
        role: 'system',
        content: SYSTEM_PROMPT_JSON,
      });

      if (calls === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: 'not json' } }],
          }),
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Test Grant',
                  deadline: null,
                  studyLevels: ['master'],
                }),
              },
            },
          ],
        }),
      };
    });

    const result = await callLlmJson({
      text: 'Test Grant open to master students.',
      prompt: 'Extract title, deadline, and studyLevels as JSON.',
      schema,
      env: {
        LLM_BASE_URL: 'https://api.example.com/v1',
        LLM_API_KEY: 'pk',
        LLM_MODEL: 'm1',
      },
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      data: {
        title: 'Test Grant',
        deadline: null,
        studyLevels: ['master'],
      },
    });
  });
});

describe('extractor service', () => {
  const env = {
    LLM_BASE_URL: 'https://api.example.com/v1',
    LLM_API_KEY: 'pk',
    LLM_MODEL: 'm1',
  };

  it('returns an error without calling fetch for blank text', async () => {
    const fetchSpy = vi.fn();
    const res = await extractScholarship('   ', { env, fetchImpl: fetchSpy });
    expect(res.error).toMatch(/empty/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('extracts scholarship JSON matching ScholarshipExtractionSchema including languageRequirements', async () => {
    const payload = {
      title: 'Example Scholarship',
      provider: 'Example Foundation',
      description: 'Supports master study.',
      applicationUrl: null,
      amount: null,
      currency: null,
      fullyFunded: true,
      applicationsOpen: false,
      deadline: '2027-03-31',
      studyLevels: ['master'],
      fieldsOfStudy: null,
      destinationCountries: ['United Kingdom'],
      eligibleNationalities: [],
      minGpa: null,
      languageRequirements: [{ language: 'English', test: 'IELTS', minScore: '6.5' }],
      otherRequirements: null,
    };

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '```json\n' + JSON.stringify(payload) + '\n```' } }],
      }),
    }));

    const res = await extractScholarship('Example Scholarship text', {
      env,
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ data: payload });
    expect(ScholarshipExtractionSchema.safeParse(res.data).success).toBe(true);
  });

  it('validates ISO YYYY-MM-DD real dates for deadline and rejects fake dates', () => {
    expect(isValidIsoDate('2027-03-31')).toBe(true);
    expect(isValidIsoDate('2027-02-30')).toBe(false);
    expect(isValidIsoDate('31 March 2027')).toBe(false);
    expect(
      ScholarshipExtractionSchema.shape.deadline.safeParse('2027-02-30').success
    ).toBe(false);
    expect(
      ScholarshipExtractionSchema.shape.deadline.safeParse('2027-03-31').success
    ).toBe(true);
    expect(
      ScholarshipExtractionSchema.shape.deadline.safeParse(null).success
    ).toBe(true);
    expect(
      ScholarshipExtractionSchema.shape.applicationsOpen.safeParse(true).success
    ).toBe(true);
    expect(
      ScholarshipExtractionSchema.shape.applicationsOpen.safeParse(false).success
    ).toBe(true);
    expect(
      ScholarshipExtractionSchema.shape.applicationsOpen.safeParse(null).success
    ).toBe(true);
  });

  it('cleans HTML without inserting spaces around inline elements', () => {
    const html =
      '<main><h1>Chevening</h1><p>Applications for <span>202</span><span>7</span>-<strong>202</strong><em>8</em> are closed.</p></main>';
    expect(cleanHtmlToText(html)).toBe(
      'Chevening\nApplications for 2027-2028 are closed.'
    );
  });

  it('retries once on invalid extraction JSON and returns { error } if still invalid', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: 'not valid json' } }],
      }),
    }));

    const res = await extractScholarship('Some scholarship page.', {
      env,
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.error).toMatch(/failed after retry/i);
  });
});
