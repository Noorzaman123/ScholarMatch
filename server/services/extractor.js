import { z } from 'zod';
import { callLLM } from './llm.js';

export const DEGREE_LEVEL_VALUES = ['bachelors', 'masters', 'phd', 'postdoc'];

export const CriteriaSchema = z.object({
  minGpa: z.number().min(0).max(4).nullable(),
  minIelts: z.number().min(0).max(9).nullable(),
  degreeLevels: z.array(z.enum(DEGREE_LEVEL_VALUES)).nullable(),
  fields: z.array(z.string().min(1)).nullable(),
  nationalities: z.array(z.string().min(1)).nullable(),
});

export const EMPTY_CRITERIA = {
  minGpa: null,
  minIelts: null,
  degreeLevels: null,
  fields: null,
  nationalities: null,
};

/**
 * Build OpenAI-compatible chat messages to extract structured scholarship criteria
 * from plain-text eligibility descriptions.
 */
export function buildExtractionPrompt(eligibilityText) {
  return [
    {
      role: 'system',
      content: [
        'You extract structured scholarship eligibility criteria from text.',
        'Return ONLY valid JSON with these exact 5 keys:',
        '{',
        '  "minGpa": number (0.0-4.0) | null,',
        '  "minIelts": number (0.0-9.0) | null,',
        '  "degreeLevels": ("bachelors" | "masters" | "phd" | "postdoc")[] | null,',
        '  "fields": string[] | null,',
        '  "nationalities": string[] | null',
        '}',
        'Rules:',
        '- If a criterion is NOT explicitly stated in the text, set it to null. NEVER guess.',
        '- Use ["any"] for fields only if the text explicitly says open to all/any fields.',
        '- Use ["all"] for nationalities only if the text explicitly says open to all nationalities.',
        '- Do not include markdown or commentary outside the JSON object.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `Extract eligibility criteria from the following text:\n\n${String(
        eligibilityText || ''
      ).trim()}`,
    },
  ];
}

/**
 * Strip optional markdown JSON code fences and parse JSON safely.
 */
export function parseJsonContent(rawContent) {
  const text = String(rawContent || '').trim();
  const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const jsonText = fenceMatch ? fenceMatch[1].trim() : text;
  return JSON.parse(jsonText);
}

function validateCriteriaPayload(rawContent) {
  let parsed;
  try {
    parsed =
      typeof rawContent === 'string' ? parseJsonContent(rawContent) : rawContent;
  } catch (err) {
    return {
      success: false,
      error: `Invalid JSON: ${err.message}`,
    };
  }

  const check = CriteriaSchema.safeParse(parsed);
  if (!check.success) {
    const details = check.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    return {
      success: false,
      error: `Schema validation failed: ${details}`,
    };
  }

  return {
    success: true,
    data: check.data,
  };
}

/**
 * Extract structured criteria JSON from eligibilityText using an LLM.
 * Validates output with Zod and retries once on parse/validation failure.
 *
 * @param {string} eligibilityText
 * @param {object} [options]
 * @param {(messages: Array, opts?: object) => Promise<{content: string} | string>} [options.llm]
 * @returns {Promise<{minGpa: number|null, minIelts: number|null, degreeLevels: string[]|null, fields: string[]|null, nationalities: string[]|null}>}
 */
export async function extractCriteria(eligibilityText, options = {}) {
  const trimmed = String(eligibilityText || '').trim();
  if (!trimmed) {
    return { ...EMPTY_CRITERIA };
  }

  const { llm = callLLM, llmOptions = {} } = options;
  const promptMessages = buildExtractionPrompt(trimmed);

  // Attempt 1
  const firstRaw = await llm(promptMessages, {
    temperature: 0,
    ...llmOptions,
  });
  const firstContent =
    typeof firstRaw === 'string' ? firstRaw : firstRaw?.content;
  const firstCheck = validateCriteriaPayload(firstContent);
  if (firstCheck.success) {
    return firstCheck.data;
  }

  // Retry once on failure
  const retryMessages = [
    ...promptMessages,
    {
      role: 'assistant',
      content: String(firstContent || ''),
    },
    {
      role: 'user',
      content: `Your previous response was invalid (${firstCheck.error}). Return ONLY a valid JSON object matching the exact schema with null for any unstated fields.`,
    },
  ];

  const secondRaw = await llm(retryMessages, {
    temperature: 0,
    ...llmOptions,
  });
  const secondContent =
    typeof secondRaw === 'string' ? secondRaw : secondRaw?.content;
  const secondCheck = validateCriteriaPayload(secondContent);
  if (secondCheck.success) {
    return secondCheck.data;
  }

  throw new Error(
    `Failed to extract valid criteria after retry: ${secondCheck.error}`
  );
}
