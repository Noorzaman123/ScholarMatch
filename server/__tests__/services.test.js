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
  EXTRACTOR_VERSION,
  ScholarshipExtractionSchema,
  extractScholarship,
  isValidIsoDate,
  verifyRequirementQuotes,
} from '../services/extractor.js';
import { cleanHtmlToText, computeSourceContentHash } from '../utils/html.js';
import {
  fetchCheveningSource,
  parseCheveningEligibilityRequirements,
} from '../services/sources/chevening.js';
import {
  extractEligibleNationalities,
  extractFieldsOfStudy,
  extractLanguageRequirements,
  extractMinGpa,
  fetchStudyQaSource,
} from '../services/sources/studyqa.js';
import {
  buildScholarshipFilter,
  getScholarshipById,
} from '../controllers/scholarshipController.js';
import { resolveScholarshipStatus, runSync } from '../services/syncService.js';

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
      reasoningEffort: null,
      maxTokens: null,
    });

    const res = await callLLM(
      [{ role: 'user', content: 'Hi' }],
      { env, fetchImpl: fetchMock, logger: { log: vi.fn() } }
    );

    expect(res.error).toBeUndefined();
    expect(res.content).toBe('Hello from provider');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sentBody).not.toHaveProperty('reasoning_effort');
    expect(sentBody).not.toHaveProperty('max_tokens');
  });

  it('sends reasoning_effort and max_tokens only when set in env and logs token usage', async () => {
    const fetchMock = vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      expect(body.reasoning_effort).toBe('low');
      expect(body.max_tokens).toBe(3500);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: 'test-model',
          choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }],
          usage: {
            prompt_tokens: 100,
            completion_tokens: 50,
            completion_tokens_details: { reasoning_tokens: 10 },
          },
        }),
      };
    });
    const logger = { log: vi.fn() };

    await callLLM([{ role: 'user', content: 'Hi' }], {
      env: {
        LLM_BASE_URL: 'https://api.example.com/v1',
        LLM_API_KEY: 'secret-key',
        LLM_MODEL: 'test-model',
        LLM_REASONING_EFFORT: 'low',
        LLM_MAX_TOKENS: '3500',
      },
      fetchImpl: fetchMock,
      logger,
    });

    expect(logger.log).toHaveBeenCalledWith(
      '[llm] model=test-model prompt_tokens=100 completion_tokens=50 reasoning_tokens=10 finish_reason=stop wait_ms=0'
    );
  });

  it('waits >= 60s (or Retry-After) and retries once when finish_reason is length', async () => {
    const schema = z.object({ title: z.string() });
    const sleeps = [];
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return {
          ok: true,
          status: 200,
          headers: { get: (h) => (h.toLowerCase() === 'retry-after' ? '75' : null) },
          json: async () => ({
            choices: [{ message: { content: '{"title": "cut' }, finish_reason: 'length' }],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '{"title":"Done"}' }, finish_reason: 'stop' }],
        }),
      };
    });

    const res = await callLlmJson({
      text: 'Some scholarship',
      prompt: 'Extract title',
      schema,
      env: {
        LLM_BASE_URL: 'https://api.example.com/v1',
        LLM_API_KEY: 'pk',
        LLM_MODEL: 'm1',
      },
      fetchImpl: fetchMock,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
      logger: { log: vi.fn() },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([75000]);
    expect(res).toEqual({ data: { title: 'Done' } });
  });

  it('returns truncated error after second finish_reason length and never exceeds 2 attempts', async () => {
    const schema = z.object({ title: z.string() });
    const sleeps = [];
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '{"title":' }, finish_reason: 'length' }],
      }),
    }));

    const res = await callLlmJson({
      text: 'Some scholarship',
      prompt: 'Extract title',
      schema,
      env: {
        LLM_BASE_URL: 'https://api.example.com/v1',
        LLM_API_KEY: 'pk',
        LLM_MODEL: 'm1',
      },
      fetchImpl: fetchMock,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
      logger: { log: vi.fn() },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([60000]);
    expect(res).toEqual({ error: 'Output truncated (finish_reason length)' });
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

  it('extracts scholarship JSON matching ScholarshipExtractionSchema and builds prefixed otherRequirements', async () => {
    const sourceText =
      'Example Scholarship\nMust hold a degree.\nHave two years’ work experience.\n*Note: full-time.';
    const llmPayload = {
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
      otherRequirements: [
        {
          type: 'must',
          quotes: ['Have two years’ work experience.', '*Note: full-time.'],
        },
      ],
    };

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: { content: '```json\n' + JSON.stringify(llmPayload) + '\n```' },
            finish_reason: 'stop',
          },
        ],
      }),
    }));

    const res = await extractScholarship(sourceText, {
      env,
      fetchImpl: fetchMock,
      logger: { log: vi.fn(), error: vi.fn() },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ScholarshipExtractionSchema.safeParse(llmPayload).success).toBe(true);
    expect(res.data.otherRequirements).toEqual([
      'Must: Have two years’ work experience. *Note: full-time.',
    ]);
    expect(res.meta.attemptStats).toEqual([
      { attempt: 1, droppedQuotesCount: 0, droppedQuotes: [] },
    ]);
  });

  it('verifies quotes against source: handles line breaks, non-breaking hyphens, curly apostrophes, asterisks, and drops paraphrases', () => {
    const source = [
      'Hold an undergraduate degree\nthat qualifies you.',
      'Be a citizen of a Chevening\u2011eligible country\u2019s scheme.',
      'Are an immediate relative* of an employee.',
      '*Immediate relatives are defined as parents.',
    ].join('\n');

    const { items, droppedQuotes } = verifyRequirementQuotes(
      [
        {
          type: 'must',
          quotes: ['Hold an undergraduate degree that qualifies you.'],
        },
        {
          type: 'must',
          quotes: ["Be a citizen of a Chevening-eligible country's scheme."],
        },
        {
          type: 'not_eligible_if',
          quotes: [
            'Are an immediate relative of an employee.',
            '*Immediate relatives are defined as parents.',
          ],
        },
        {
          type: 'must',
          quotes: ['This paraphrased sentence does not exist on the page.'],
        },
      ],
      source
    );

    expect(droppedQuotes).toEqual([
      'This paraphrased sentence does not exist on the page.',
    ]);
    expect(items).toEqual([
      'Must: Hold an undergraduate degree that qualifies you.',
      'Must: Be a citizen of a Chevening\u2011eligible country\u2019s scheme.',
      'Not eligible if you: Are an immediate relative* of an employee. *Immediate relatives are defined as parents.',
    ]);
  });

  it('retries once when quotes are paraphrased and fails record if still ungrounded after retry', async () => {
    const source = 'Must hold an undergraduate degree.';
    const makeResponse = (quoteText) => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Test Scholarship',
                provider: null,
                description: null,
                applicationUrl: null,
                amount: null,
                currency: null,
                fullyFunded: null,
                applicationsOpen: null,
                deadline: null,
                studyLevels: null,
                fieldsOfStudy: null,
                destinationCountries: null,
                eligibleNationalities: null,
                minGpa: null,
                languageRequirements: null,
                otherRequirements: [{ type: 'must', quotes: [quoteText] }],
              }),
            },
            finish_reason: 'stop',
          },
        ],
      }),
    });

    // Case 1: Attempt 1 paraphrased -> retry succeeds with verbatim
    let calls = 0;
    const retrySucceedsFetch = vi.fn(async () => {
      calls += 1;
      return calls === 1
        ? makeResponse('Need a bachelor degree.')
        : makeResponse('Must hold an undergraduate degree.');
    });
    const okRes = await extractScholarship(source, {
      env,
      fetchImpl: retrySucceedsFetch,
      logger: { log: vi.fn(), error: vi.fn() },
    });
    expect(retrySucceedsFetch).toHaveBeenCalledTimes(2);
    expect(okRes.data.otherRequirements).toEqual([
      'Must: Must hold an undergraduate degree.',
    ]);
    expect(okRes.meta.attemptStats.map((a) => a.droppedQuotesCount)).toEqual([1, 0]);

    // Case 2: Both attempts paraphrased -> fails with ungrounded quotes: 1
    const alwaysFailFetch = vi.fn(async () => makeResponse('Need a bachelor degree.'));
    const failLogger = { log: vi.fn(), error: vi.fn() };
    const failRes = await extractScholarship(source, {
      env,
      fetchImpl: alwaysFailFetch,
      logger: failLogger,
    });
    expect(alwaysFailFetch).toHaveBeenCalledTimes(2);
    expect(failRes.error).toBe('ungrounded quotes: 1');
    expect(failRes.meta.attemptStats.map((a) => a.droppedQuotesCount)).toEqual([1, 1]);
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

  it('passes timeline-only text without explicit status and expects applicationsOpen null', async () => {
    const timelineOnlyText =
      'Example Scholarship\nAugust 2026\nApplications open\nOctober 2026\nApplications close';

    const fetchMock = vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      expect(body.messages[1].content).toContain('Month names in a timeline');
      expect(body.messages[1].content).toContain(timelineOnlyText);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Example Scholarship',
                  provider: null,
                  description: null,
                  applicationUrl: null,
                  amount: null,
                  currency: null,
                  fullyFunded: null,
                  applicationsOpen: null,
                  deadline: null,
                  studyLevels: null,
                  fieldsOfStudy: null,
                  destinationCountries: null,
                  eligibleNationalities: null,
                  minGpa: null,
                  languageRequirements: null,
                  otherRequirements: null,
                }),
              },
            },
          ],
        }),
      };
    });

    const res = await extractScholarship(timelineOnlyText, {
      env,
      fetchImpl: fetchMock,
    });

    expect(res.data.applicationsOpen).toBeNull();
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

  it('omits otherRequirements from prompt and schema when includeOtherRequirements is false', async () => {
    const basePayload = {
      title: 'Chevening Scholarship',
      provider: null,
      description: 'Funds a master\'s degree in the UK.',
      applicationUrl: null,
      amount: null,
      currency: null,
      fullyFunded: null,
      applicationsOpen: null,
      deadline: null,
      studyLevels: ['master'],
      fieldsOfStudy: null,
      destinationCountries: ['United Kingdom'],
      eligibleNationalities: null,
      minGpa: null,
      languageRequirements: null,
    };

    const fetchMock = vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      expect(body.messages[1].content).not.toContain('"otherRequirements"');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify(basePayload) }, finish_reason: 'stop' }],
        }),
      };
    });

    const res = await extractScholarship('Chevening text', {
      includeOtherRequirements: false,
      env,
      fetchImpl: fetchMock,
      logger: { log: vi.fn(), error: vi.fn() },
    });

    expect(res.data).toEqual(basePayload);
    expect(res.data).not.toHaveProperty('otherRequirements');
  });
});

describe('chevening deterministic HTML parser', () => {
  it('parses both lists with prefixes, preserves multi-sentence items, handles nested ul, and appends matching footnote', () => {
    const fixtureHtml = `
      <main>
        <h3><span>To be eligible for a Chevening Scholarship you must:</span></h3>
        <ul>
          <li>Be a citizen of an eligible country.
            <ul>
              <li>Apply from an ODA-eligible country. Follow-up sentence stays together.</li>
            </ul>
          </li>
          <li>Hold an undergraduate degree. Second sentence here.</li>
        </ul>
        <h3>You are not eligible for a Chevening Scholarship if you:</h3>
        <ul>
          <li>Hold British citizenship.</li>
          <li>Are an employee or immediate relative* of an employee. Contractors are also ineligible.</li>
        </ul>
        <p>*Immediate relatives are defined as parents, siblings, children, or spouse.</p>
      </main>
    `;

    const parsed = parseCheveningEligibilityRequirements(fixtureHtml);
    expect(parsed.mustCount).toBe(3);
    expect(parsed.notEligibleCount).toBe(2);
    expect(parsed.items).toEqual([
      'Must: Be a citizen of an eligible country.',
      'Must: Apply from an ODA-eligible country. Follow-up sentence stays together.',
      'Must: Hold an undergraduate degree. Second sentence here.',
      'Not eligible if you: Hold British citizenship.',
      'Not eligible if you: Are an employee or immediate relative* of an employee. Contractors are also ineligible. *Immediate relatives are defined as parents, siblings, children, or spouse.',
    ]);
  });

  it('throws when either required heading or list is missing', () => {
    expect(() =>
      parseCheveningEligibilityRequirements(
        '<h3>To be eligible for a Chevening Scholarship you must:</h3><ul><li>Item</li></ul>'
      )
    ).toThrow(/Missing required heading/i);

    expect(() =>
      parseCheveningEligibilityRequirements(
        '<h3>To be eligible for a Chevening Scholarship you must:</h3><p>No list</p><h3>You are not eligible for a Chevening Scholarship if you:</h3><ul><li>A</li></ul>'
      )
    ).toThrow(/Missing <ul>/i);
  });
});

describe('syncService and extractor versioning', () => {
  it('changes contentHash when EXTRACTOR_VERSION changes', async () => {
    expect(EXTRACTOR_VERSION).toBe('5');
    const h1 = computeSourceContentHash(['page one', 'Algeria|Pakistan'], '5');
    const h2 = computeSourceContentHash(['page one', 'Algeria|Pakistan'], '6');
    expect(h1).not.toBe(h2);

    const minimalEligHtml =
      '<h3>To be eligible for a Chevening Scholarship you must:</h3><ul><li>Must item</li></ul>' +
      '<h3>You are not eligible for a Chevening Scholarship if you:</h3><ul><li>Excl item</li></ul>';

    const fakeFetcher = {
      fetchText: vi.fn(async (url) => {
        if (url.endsWith('.xml')) {
          return '<urlset><url><loc>https://www.chevening.org/scholarship/pakistan/</loc></url></urlset>';
        }
        if (url.includes('/eligibility/')) return minimalEligHtml;
        return '<main><p>Chevening text</p></main>';
      }),
    };

    const srcV1 = await fetchCheveningSource({
      fetcher: fakeFetcher,
      extractorVersion: '4',
    });
    const srcV2 = await fetchCheveningSource({
      fetcher: fakeFetcher,
      extractorVersion: '5',
    });
    expect(srcV1.contentHash).not.toBe(srcV2.contentHash);
  });

  it('assigns status expired, active, or unverified by rule', () => {
    const now = new Date('2026-12-04T00:00:00.000Z');
    expect(
      resolveScholarshipStatus({
        deadline: new Date('2026-12-01T00:00:00.000Z'),
        applicationsOpen: true,
        now,
      })
    ).toBe('expired');
    expect(
      resolveScholarshipStatus({
        deadline: '2027-03-31',
        applicationsOpen: true,
        now,
      })
    ).toBe('active');
    expect(
      resolveScholarshipStatus({
        deadline: null,
        applicationsOpen: true,
        now,
      })
    ).toBe('active');
    expect(
      resolveScholarshipStatus({
        deadline: null,
        applicationsOpen: false,
        now,
      })
    ).toBe('unverified');
    expect(
      resolveScholarshipStatus({
        deadline: null,
        applicationsOpen: null,
        now,
      })
    ).toBe('unverified');
  });

  it('skips AI call on unchanged contentHash, updates only timestamps, and does not wait', async () => {
    const now = new Date('2026-12-04T06:00:00.000Z');
    const sourceData = {
      externalId: 'chevening-scholarships',
      sourceUrl: 'https://www.chevening.org/resource-hub/guidance/eligibility/',
      provider: 'Chevening (UK Government, FCDO)',
      applicationUrl: 'https://www.chevening.org/apply/',
      combinedText: 'Chevening text',
      eligibleNationalities: ['Pakistan'],
      contentHash: 'same-hash-123',
    };

    const fakeModel = {
      findOne: vi.fn(async () => ({
        _id: 'doc-1',
        source: 'chevening',
        externalId: 'chevening-scholarships',
        contentHash: 'same-hash-123',
      })),
      updateOne: vi.fn(async () => ({ modifiedCount: 1 })),
      findOneAndUpdate: vi.fn(),
    };
    const fakeExtract = vi.fn();
    const fakeSleep = vi.fn();
    const fakeLogger = { log: vi.fn(), error: vi.fn() };

    const summary = await runSync({
      sources: [{ name: 'chevening', fetch: async () => [sourceData] }],
      ScholarshipModel: fakeModel,
      extractFn: fakeExtract,
      minGapMs: 60000,
      sleepImpl: fakeSleep,
      now,
      logger: fakeLogger,
    });

    expect(summary).toEqual({
      fetched: 1,
      unchanged: 1,
      updated: 0,
      failed: 0,
    });
    expect(fakeExtract).not.toHaveBeenCalled();
    expect(fakeSleep).not.toHaveBeenCalled();
    expect(fakeModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fakeModel.updateOne).toHaveBeenCalledWith(
      { _id: 'doc-1' },
      { $set: { lastFetchedAt: now, lastVerified: now } }
    );
  });

  it('paces consecutive extraction calls by LLM_MIN_GAP_MS without delaying unchanged records', async () => {
    let clock = 1000;
    const sleeps = [];
    const records = [
      {
        externalId: 'r1',
        sourceUrl: 'https://example.com/1',
        combinedText: 'Record 1',
        contentHash: 'h1',
      },
      {
        externalId: 'r2-unchanged',
        sourceUrl: 'https://example.com/2',
        combinedText: 'Record 2',
        contentHash: 'h2-same',
      },
      {
        externalId: 'r3',
        sourceUrl: 'https://example.com/3',
        combinedText: 'Record 3',
        contentHash: 'h3',
      },
    ];

    const fakeModel = {
      findOne: vi.fn(async ({ externalId }) =>
        externalId === 'r2-unchanged' ? { _id: 'id-2', contentHash: 'h2-same' } : null
      ),
      updateOne: vi.fn(async () => ({ modifiedCount: 1 })),
      findOneAndUpdate: vi.fn(async () => ({})),
    };
    const fakeExtract = vi.fn(async () => ({
      data: {
        title: 'Test',
        provider: null,
        description: null,
        applicationUrl: null,
        amount: null,
        currency: null,
        fullyFunded: null,
        applicationsOpen: null,
        deadline: null,
        studyLevels: null,
        fieldsOfStudy: null,
        destinationCountries: null,
        eligibleNationalities: null,
        minGpa: null,
        languageRequirements: null,
        otherRequirements: null,
      },
    }));

    const summary = await runSync({
      sources: [{ name: 'test', fetch: async () => records }],
      ScholarshipModel: fakeModel,
      extractFn: fakeExtract,
      minGapMs: 60000,
      nowMs: () => clock,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
        clock += ms;
      },
      logger: { log: vi.fn(), error: vi.fn() },
    });

    expect(summary).toEqual({ fetched: 3, unchanged: 1, updated: 2, failed: 0 });
    expect(fakeExtract).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([60000]);
  });

  it('keeps previous stored data and counts failed if extraction fails', async () => {
    const sourceData = {
      externalId: 'chevening-scholarships',
      sourceUrl: 'https://www.chevening.org/resource-hub/guidance/eligibility/',
      combinedText: 'Chevening text',
      contentHash: 'new-hash-456',
    };

    const fakeModel = {
      findOne: vi.fn(async () => ({
        _id: 'doc-1',
        contentHash: 'old-hash-123',
      })),
      updateOne: vi.fn(),
      findOneAndUpdate: vi.fn(),
    };
    const fakeExtract = vi.fn(async () => ({
      error: 'LLM JSON validation failed after retry',
    }));
    const fakeLogger = { log: vi.fn(), error: vi.fn() };

    const summary = await runSync({
      sources: [{ name: 'chevening', fetch: async () => [sourceData] }],
      ScholarshipModel: fakeModel,
      extractFn: fakeExtract,
      logger: fakeLogger,
    });

    expect(summary).toEqual({
      fetched: 1,
      unchanged: 0,
      updated: 0,
      failed: 1,
    });
    expect(fakeModel.updateOne).not.toHaveBeenCalled();
    expect(fakeModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fakeLogger.error).toHaveBeenCalledTimes(1);
  });

  it('counts failed and keeps previous data when HTML requirement parser throws', async () => {
    const fakeModel = {
      findOne: vi.fn(),
      updateOne: vi.fn(),
      findOneAndUpdate: vi.fn(),
    };
    const fakeExtract = vi.fn();
    const fakeLogger = { log: vi.fn(), error: vi.fn() };

    const summary = await runSync({
      sources: [
        {
          name: 'chevening',
          fetch: async () => {
            throw new Error('Missing required heading: "to be eligible"');
          },
        },
      ],
      ScholarshipModel: fakeModel,
      extractFn: fakeExtract,
      logger: fakeLogger,
    });

    expect(summary).toEqual({
      fetched: 0,
      unchanged: 0,
      updated: 0,
      failed: 1,
    });
    expect(fakeExtract).not.toHaveBeenCalled();
    expect(fakeModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fakeLogger.error).toHaveBeenCalledTimes(1);
  });
});

describe('studyqa adapter and scholarship controller', () => {
  it('maps StudyQA list and detail responses into structured scholarship records', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.includes('/scholarships?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [{ id: 101, name: 'Test Grant' }],
          }),
        };
      }
      if (url.includes('/scholarships/101')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              id: 101,
              name: 'Test Grant',
              url: 'https://studyqa.com/scholarships/view/101',
              official_url: 'https://uni.example.edu/grant',
              provider_country: { name: 'Germany' },
              university: { id: 9, name: 'Example University' },
              coverage: ['tuition', 'stipend'],
              amount: { amount: 12000, currency: 'EUR' },
              application_deadline: { date: '2027-02-15', estimated: false, note: null },
              levels: ['master'],
              description: 'Supports master students.',
              benefits: null,
              how_to_apply: 'Apply online.',
              eligible_countries_note: null,
              checked_at: '2026-12-01T00:00:00Z',
            },
          }),
        };
      }
      return { ok: false, status: 404 };
    });

    const records = await fetchStudyQaSource({
      limit: 1,
      delayMs: 0,
      fetchImpl: fetchMock,
      sleepImpl: async () => {},
    });

    expect(records).toHaveLength(1);
    expect(records[0].externalId).toBe('101');
    expect(records[0].attributionUrl).toBe('https://studyqa.com/scholarships/view/101');
    expect(records[0].structuredData).toMatchObject({
      title: 'Test Grant',
      provider: 'Example University',
      amount: 12000,
      currency: 'EUR',
      fullyFunded: true,
      applicationsOpen: true,
      deadline: '2027-02-15',
      studyLevels: ['master'],
      destinationCountries: ['Germany'],
      minGpa: null,
      eligibleNationalities: null,
    });
  });

  it('builds MongoDB filters safely and validates scholarship id on detail route', async () => {
    const filter = buildScholarshipFilter({
      status: 'all',
      q: 'Chevening',
      studyLevel: 'masters',
      country: 'United Kingdom',
      fullyFunded: 'true',
    });

    expect(filter.status).toEqual({ $ne: 'removed' });
    expect(filter.studyLevels).toBe('master');
    expect(filter.fullyFunded).toBe(true);
    expect(filter.$or).toHaveLength(4);

    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    await getScholarshipById({ params: { id: 'not-an-object-id' } }, { status, json });
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ message: 'Invalid scholarship id.' });
  });

  it('deterministically extracts explicit GPA, language, fields, and open nationalities from StudyQA text', () => {
    expect(extractMinGpa('Minimum GPA of 3.5 required.')).toBe(3.5);
    expect(extractMinGpa('Strong academics required.')).toBeNull();

    expect(extractLanguageRequirements('IELTS 6.5 or JLPT N4 level expected.')).toEqual([
      { language: 'English', test: 'IELTS', minScore: '6.5' },
      { language: 'Japanese', test: 'JLPT', minScore: 'N4' },
    ]);

    expect(extractFieldsOfStudy('Outstanding undergraduate students studying Computer Science.')).toEqual([
      'Computer Science & Engineering',
    ]);
    expect(extractFieldsOfStudy('Open to all research disciplines.')).toEqual(['any']);

    expect(extractEligibleNationalities('Open to students anywhere in the world.', null)).toEqual(['all']);
    expect(extractEligibleNationalities('Ordinarily resident in a non-G20 country.', null)).toBeNull();
    expect(extractEligibleNationalities('All nationalities welcome.', 'Asia only')).toBeNull();
  });
});
