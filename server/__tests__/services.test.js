import { describe, expect, it, vi } from 'vitest';
import { callLLM, getLlmConfig } from '../services/llm.js';
import {
  EMPTY_CRITERIA,
  buildExtractionPrompt,
  extractCriteria,
} from '../services/extractor.js';

describe('llm service', () => {
  it('runs in MOCK mode without calling fetch when LLM_API_KEY is missing', async () => {
    const fetchSpy = vi.fn();
    const res = await callLLM(
      [{ role: 'user', content: 'Say hello' }],
      { env: {}, fetchImpl: fetchSpy }
    );

    expect(res.isMock).toBe(true);
    expect(res.model).toBe('mock');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reads config from env and sends an OpenAI-compatible request', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      expect(url).toBe('https://api.example.com/v1/chat/completions');
      expect(init.headers.Authorization).toBe('Bearer test-key');
      const body = JSON.parse(init.body);
      expect(body.model).toBe('test-model');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'test-model',
          choices: [{ message: { content: 'Hello from fake provider' } }],
          usage: { total_tokens: 12 },
        }),
      };
    });

    const env = {
      LLM_BASE_URL: 'https://api.example.com/v1/',
      LLM_API_KEY: 'test-key',
      LLM_MODEL: 'test-model',
    };

    expect(getLlmConfig(env).fallback).toBeNull();

    const res = await callLLM(
      [{ role: 'user', content: 'Hi' }],
      { env, fetchImpl: fetchMock }
    );

    expect(res.isMock).toBe(false);
    expect(res.content).toBe('Hello from fake provider');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries HTTP 429 responses with exponential backoff', async () => {
    const delays = [];
    let attempt = 0;

    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt <= 2) {
        return {
          ok: false,
          status: 429,
          headers: { get: () => null },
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
          LLM_BASE_URL: 'https://primary.test/v1',
          LLM_API_KEY: 'pk',
          LLM_MODEL: 'm1',
        },
        baseDelayMs: 100,
        maxRetries: 2,
        fetchImpl: fetchMock,
        sleepImpl: async (ms) => {
          delays.push(ms);
        },
      }
    );

    expect(res.content).toBe('Recovered after 429');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([100, 200]);
  });

  it('falls back to optional fallback provider when primary fails', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.startsWith('https://primary.test')) {
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: { message: 'Service unavailable' } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'fallback-model',
          choices: [{ message: { content: 'Handled by fallback' } }],
        }),
      };
    });

    const res = await callLLM(
      [{ role: 'user', content: 'Test fallback' }],
      {
        env: {
          LLM_BASE_URL: 'https://primary.test/v1',
          LLM_API_KEY: 'pk',
          LLM_MODEL: 'm1',
          LLM_FALLBACK_BASE_URL: 'https://fallback.test/v1',
          LLM_FALLBACK_API_KEY: 'fk',
          LLM_FALLBACK_MODEL: 'fallback-model',
        },
        fetchImpl: fetchMock,
        sleepImpl: async () => {},
      }
    );

    expect(res.usedFallback).toBe(true);
    expect(res.content).toBe('Handled by fallback');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('extractor service', () => {
  it('builds a prompt enforcing null for unstated criteria', () => {
    const messages = buildExtractionPrompt('Requires 3.5 GPA for Masters.');
    expect(messages).toHaveLength(2);
    expect(messages[0].content).toContain('NEVER guess');
    expect(messages[1].content).toContain('Requires 3.5 GPA for Masters.');
  });

  it('returns EMPTY_CRITERIA without calling LLM for blank text', async () => {
    const fakeLlm = vi.fn();
    const res = await extractCriteria('   ', { llm: fakeLlm });
    expect(res).toEqual(EMPTY_CRITERIA);
    expect(fakeLlm).not.toHaveBeenCalled();
  });

  it('extracts valid criteria JSON (including fenced JSON) with null for unstated fields', async () => {
    const fakeLlm = vi.fn(async () => ({
      content: [
        '```json',
        JSON.stringify({
          minGpa: 3.5,
          minIelts: null,
          degreeLevels: ['masters'],
          fields: ['Computer Science'],
          nationalities: null,
        }),
        '```',
      ].join('\n'),
    }));

    const result = await extractCriteria(
      'Open to Masters students in Computer Science with GPA 3.5 or higher.',
      { llm: fakeLlm }
    );

    expect(fakeLlm).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      minGpa: 3.5,
      minIelts: null,
      degreeLevels: ['masters'],
      fields: ['Computer Science'],
      nationalities: null,
    });
  });

  it('retries once when first LLM response fails Zod validation and succeeds on retry', async () => {
    let calls = 0;
    const fakeLlm = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        // Invalid: minGpa out of range and invalid degreeLevel
        return {
          content: JSON.stringify({
            minGpa: 9.5,
            minIelts: null,
            degreeLevels: ['undergrad'],
            fields: null,
            nationalities: null,
          }),
        };
      }
      return {
        content: JSON.stringify({
          minGpa: 3.2,
          minIelts: 6.5,
          degreeLevels: ['bachelors'],
          fields: ['any'],
          nationalities: ['all'],
        }),
      };
    });

    const result = await extractCriteria(
      'Bachelors in any field, all nationalities, GPA 3.2, IELTS 6.5.',
      { llm: fakeLlm }
    );

    expect(fakeLlm).toHaveBeenCalledTimes(2);
    expect(result.minGpa).toBe(3.2);
    expect(result.degreeLevels).toEqual(['bachelors']);
  });

  it('throws an error when both initial attempt and retry fail validation', async () => {
    const fakeLlm = vi.fn(async () => ({ content: 'not valid json at all' }));

    await expect(
      extractCriteria('Some eligibility text.', { llm: fakeLlm })
    ).rejects.toThrow(/Failed to extract valid criteria after retry/);
    expect(fakeLlm).toHaveBeenCalledTimes(2);
  });
});
