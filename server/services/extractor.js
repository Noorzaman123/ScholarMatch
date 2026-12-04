import { z } from 'zod';
import { STUDY_LEVELS } from '../models/Scholarship.js';
import { callLlmJson } from './llm.js';

export const EXTRACTOR_VERSION = '5';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export const IsoDateStringOrNull = z
  .string()
  .refine(isValidIsoDate, {
    message: 'deadline must be a valid YYYY-MM-DD date',
  })
  .nullable();

export const LanguageRequirementSchema = z.object({
  language: z.string().nullable(),
  test: z.string().nullable(),
  minScore: z.string().nullable(),
});

export const RequirementQuoteItemSchema = z.object({
  type: z.enum(['must', 'not_eligible_if']),
  quotes: z.array(z.string().min(1)).min(1),
});

export const ScholarshipExtractionSchema = z.object({
  title: z.string().min(1),
  provider: z.string().nullable(),
  description: z.string().nullable(),
  applicationUrl: z.string().nullable(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  fullyFunded: z.boolean().nullable(),
  applicationsOpen: z.boolean().nullable(),
  deadline: IsoDateStringOrNull,
  studyLevels: z.array(z.enum(STUDY_LEVELS)).nullable(),
  fieldsOfStudy: z.array(z.string().min(1)).nullable(),
  destinationCountries: z.array(z.string().min(1)).nullable(),
  eligibleNationalities: z.array(z.string().min(1)).nullable(),
  minGpa: z.number().nullable(),
  languageRequirements: z.array(LanguageRequirementSchema).nullable(),
  otherRequirements: z.array(RequirementQuoteItemSchema).nullable(),
});

export const ScholarshipBaseExtractionSchema = ScholarshipExtractionSchema.omit({
  otherRequirements: true,
});

function buildExtractionPrompt({ includeOtherRequirements = true } = {}) {
  const keys = [
    '  "title": string,',
    '  "provider": string | null,',
    '  "description": string | null (timeless 1-3 sentence factual summary; do NOT mention open/closed status or application round years; say "master\'s" if the pages say master\'s, not "postgraduate"),',
    '  "applicationUrl": string | null,',
    '  "amount": number | null (numeric award value only if a single number is stated),',
    '  "currency": string | null (3-letter code like GBP, EUR, USD if stated),',
    '  "fullyFunded": boolean | null,',
    '  "applicationsOpen": boolean | null (true or false ONLY if the page explicitly states applications are currently open or closed; otherwise null),',
    '  "deadline": string | null (YYYY-MM-DD or null),',
    '  "studyLevels": ("bachelor" | "master" | "phd" | "postdoc")[] | null,',
    '  "fieldsOfStudy": string[] | null,',
    '  "destinationCountries": string[] | null,',
    '  "eligibleNationalities": string[] | null,',
    '  "minGpa": number | null,',
    includeOtherRequirements
      ? '  "languageRequirements": { "language": string | null, "test": string | null, "minScore": string | null }[] | null,'
      : '  "languageRequirements": { "language": string | null, "test": string | null, "minScore": string | null }[] | null',
    ...(includeOtherRequirements
      ? ['  "otherRequirements": { "type": "must" | "not_eligible_if", "quotes": string[] }[] | null']
      : []),
  ];

  const rules = [
    '- deadline must be the application closing date in YYYY-MM-DD (not an offer or interview deadline). If the page does not give a full day, month and year for the application closing date, use null.',
    '- description must be timeless: do not mention whether applications are open or closed or any round years. Preserve exact degree wording (say "master\'s" if the pages say master\'s, not "postgraduate").',
    '- applicationsOpen must be true or false ONLY if a page explicitly states that applications are currently open or closed (e.g., "applications are now open/closed"). Month names in a timeline (e.g., "October 2026 Applications close") do NOT count—use null unless current open/closed status is explicitly stated.',
    ...(includeOtherRequirements
      ? [
          '- For otherRequirements, do NOT rewrite, shorten or merge. Include every condition on the page.',
          '- Each item in otherRequirements must be { "type": "must" | "not_eligible_if", "quotes": [string, ...] }:',
          '  * Use "not_eligible_if" for conditions under a heading like "You are not eligible if you:" and "must" for conditions that must be met.',
          '  * Each quote in "quotes" MUST be copied CHARACTER FOR CHARACTER from the webpage text below (one sentence per quote). Do NOT include the heading prefix ("Must:" / "Not eligible if you:") inside the quote.',
          '  * If a condition has a follow-up sentence or a footnote definition (such as "*Immediate relatives are defined as..."), include that exact sentence as another string in the SAME item\'s "quotes" array.',
          '  * Do NOT include application tips (such as email, phone, access codes, or "write a compelling application"). If no eligibility criteria are stated, use null.',
        ]
      : []),
    '- Use null when the text does NOT explicitly state a value. NEVER guess or infer.',
    '- Only populate eligibleNationalities if the page text itself explicitly states eligible nationalities/citizenships.',
    '- Use [] (empty array) ONLY when the text explicitly states there is no restriction (e.g., "open to all nationalities" or "any field of study").',
    '- Do not include extra keys or text outside the JSON object.',
  ];

  return [
    'Extract structured scholarship details and eligibility from the webpage text below.',
    'Return a JSON object with these exact keys:',
    '{',
    ...keys,
    '}',
    'Strict rules:',
    ...rules,
  ].join('\n');
}

export const EXTRACTION_PROMPT = buildExtractionPrompt({ includeOtherRequirements: true });
export const EXTRACTION_PROMPT_NO_OTHER_REQUIREMENTS = buildExtractionPrompt({
  includeOtherRequirements: false,
});

const HYPHEN_RE = /[\u2010\u2011\u2012\u2013\u2014-]/;
const SINGLE_QUOTE_RE = /[\u2018\u2019']/;
const DOUBLE_QUOTE_RE = /[\u201C\u201D"]/;

/**
 * Normalize text for verbatim quote matching while building an index map back
 * to the original string:
 * - Collapses whitespace runs (\s+) into a single space ' '
 * - Unifies hyphens / non-breaking hyphens / dashes to '-'
 * - Unifies curly single/double quotes to straight ' and "
 * - Ignores asterisks '*'
 */
export function normalizeForMatching(text) {
  const src = String(text || '');
  const chars = [];
  const origStart = [];
  const origEnd = [];

  let i = 0;
  let pendingSpaceStart = -1;

  while (i < src.length) {
    const ch = src[i];

    if (ch === '*') {
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      if (chars.length > 0 && pendingSpaceStart === -1) {
        pendingSpaceStart = i;
      }
      i += 1;
      continue;
    }

    if (pendingSpaceStart !== -1) {
      chars.push(' ');
      origStart.push(pendingSpaceStart);
      origEnd.push(i);
      pendingSpaceStart = -1;
    }

    let mapped = ch;
    if (HYPHEN_RE.test(ch)) mapped = '-';
    else if (SINGLE_QUOTE_RE.test(ch)) mapped = "'";
    else if (DOUBLE_QUOTE_RE.test(ch)) mapped = '"';

    chars.push(mapped);
    origStart.push(i);
    origEnd.push(i + 1);
    i += 1;
  }

  return {
    normalized: chars.join(''),
    origStart,
    origEnd,
  };
}

/**
 * Verify quoted otherRequirements items against the cleaned source text.
 * Keeps only quotes that match a substring of normalized source text, extracting
 * the exact original wording from sourceText. Drops and records ungrounded quotes.
 */
export function verifyRequirementQuotes(rawItems, sourceText) {
  if (rawItems === null) {
    return { items: null, droppedQuotes: [] };
  }

  const { normalized: normSource, origStart, origEnd } = normalizeForMatching(sourceText);
  const droppedQuotes = [];
  const items = [];

  for (const item of rawItems) {
    const verifiedQuotes = [];

    for (const quote of item.quotes || []) {
      const { normalized: normQuote } = normalizeForMatching(quote);
      if (!normQuote) {
        droppedQuotes.push(String(quote || '').slice(0, 80));
        continue;
      }

      const matchIdx = normSource.indexOf(normQuote);
      if (matchIdx === -1) {
        droppedQuotes.push(String(quote).slice(0, 80));
        continue;
      }

      let sliceStart = origStart[matchIdx];
      // Preserve leading '*' if the source begins with an asterisk footnote marker
      if (sliceStart > 0 && sourceText[sliceStart - 1] === '*') {
        sliceStart -= 1;
      }
      const sliceEnd = origEnd[matchIdx + normQuote.length - 1];
      const originalQuote = sourceText
        .slice(sliceStart, sliceEnd)
        .replace(/\s*\r?\n\s*/g, ' ')
        .trim();

      verifiedQuotes.push(originalQuote);
    }

    if (verifiedQuotes.length > 0) {
      const prefix = item.type === 'not_eligible_if' ? 'Not eligible if you: ' : 'Must: ';
      items.push(`${prefix}${verifiedQuotes.join(' ')}`);
    }
  }

  return {
    items: items.length > 0 ? items : null,
    droppedQuotes,
  };
}

/**
 * Extract and validate structured scholarship fields from plain page text.
 * Uses callLlmJson with post-validation quote grounding (2-attempt cap).
 * If droppedQuotes > 0 after retry, fails the record without writing partial data.
 *
 * @returns {Promise<{ data?: object | null, skipped?: boolean, error?: string, status?: number | null, meta?: object }>}
 */
export async function extractScholarship(text, options = {}) {
  const {
    includeOtherRequirements = true,
    prompt = includeOtherRequirements
      ? EXTRACTION_PROMPT
      : EXTRACTION_PROMPT_NO_OTHER_REQUIREMENTS,
    schema = includeOtherRequirements
      ? ScholarshipExtractionSchema
      : ScholarshipBaseExtractionSchema,
    contentHash = null,
    previousHash = null,
    logger = console,
    ...llmOptions
  } = options;

  const trimmed = String(text || '').trim();
  if (!trimmed) {
    return { error: 'Cannot extract scholarship from empty text.' };
  }

  const attemptStats = [];

  const result = await callLlmJson({
    prompt,
    text: trimmed,
    schema,
    contentHash,
    previousHash,
    logger,
    postValidate: includeOtherRequirements
      ? (parsedData, attemptNum) => {
          const { items, droppedQuotes } = verifyRequirementQuotes(
            parsedData.otherRequirements,
            trimmed
          );
          attemptStats.push({
            attempt: attemptNum,
            droppedQuotesCount: droppedQuotes.length,
            droppedQuotes,
          });

          logger.log?.(
            `[extractor] attempt=${attemptNum} dropped_quotes=${droppedQuotes.length}`
          );

          if (droppedQuotes.length > 0) {
            for (const snippet of droppedQuotes) {
              logger.error?.(`[extractor] dropped ungrounded quote: "${snippet}"`);
            }
            const reason = `ungrounded quotes: ${droppedQuotes.length}`;
            return {
              ok: false,
              error: reason,
              finalError: reason,
              meta: { attemptStats, droppedQuotesCount: droppedQuotes.length, droppedQuotes },
              retryFeedback: [
                `Validation rejected ${droppedQuotes.length} ungrounded quote(s) not found verbatim in the source text:`,
                ...droppedQuotes.map((q) => `- "${q}"`),
                'Copy every quote CHARACTER FOR CHARACTER from the webpage text below without changing words, adding parentheses, or merging sentences.',
              ].join('\n'),
            };
          }

          return {
            ok: true,
            data: {
              ...parsedData,
              otherRequirements: items,
            },
            meta: { attemptStats, droppedQuotesCount: 0, droppedQuotes: [] },
          };
        }
      : null,
    ...llmOptions,
  });

  return {
    ...result,
    meta: result.meta ?? { attemptStats },
  };
}
