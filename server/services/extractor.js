import { z } from 'zod';
import { STUDY_LEVELS } from '../models/Scholarship.js';
import { callLlmJson } from './llm.js';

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
  otherRequirements: z.array(z.string().min(1)).nullable(),
});

export const EXTRACTION_PROMPT = [
  'Extract structured scholarship details and eligibility from the webpage text below.',
  'Return a JSON object with these exact keys:',
  '{',
  '  "title": string,',
  '  "provider": string | null,',
  '  "description": string | null (timeless 1-3 sentence factual summary; do NOT mention open/closed status or application round years),',
  '  "applicationUrl": string | null,',
  '  "amount": number | null (numeric award value only if a single number is stated),',
  '  "currency": string | null (3-letter code like GBP, EUR, USD if stated),',
  '  "fullyFunded": boolean | null,',
  '  "applicationsOpen": boolean | null (true or false ONLY if the page explicitly says applications are open or closed; otherwise null),',
  '  "deadline": string | null (YYYY-MM-DD or null),',
  '  "studyLevels": ("bachelor" | "master" | "phd" | "postdoc")[] | null,',
  '  "fieldsOfStudy": string[] | null,',
  '  "destinationCountries": string[] | null,',
  '  "eligibleNationalities": string[] | null,',
  '  "minGpa": number | null,',
  '  "languageRequirements": { "language": string | null, "test": string | null, "minScore": string | null }[] | null,',
  '  "otherRequirements": string[] | null',
  '}',
  'Strict rules:',
  '- deadline must be YYYY-MM-DD. If the page does not give a full day, month and year, use null.',
  '- description must be timeless: do not mention whether applications are open or closed or any round years.',
  '- applicationsOpen must be true or false ONLY if the page explicitly states applications are open or closed; otherwise null.',
  '- otherRequirements must contain ONLY real ELIGIBILITY criteria (e.g., work experience, degree requirement, citizenship, return-home rule) copied closely from the page wording. Do NOT include application steps or tips (email, phone, access codes, "write a compelling application"). If no eligibility criteria are stated, use null.',
  '- Every list item must stay close to the page wording; never invent or infer requirements.',
  '- Use null when the text does NOT explicitly state a value. NEVER guess or infer.',
  '- Only populate eligibleNationalities if the page text itself explicitly states eligible nationalities/citizenships.',
  '- Use [] (empty array) ONLY when the text explicitly states there is no restriction (e.g., "open to all nationalities" or "any field of study").',
  '- Do not include extra keys or text outside the JSON object.',
].join('\n');

/**
 * Extract and validate structured scholarship fields from plain page text.
 * Uses callLlmJson (zod validation + 1 retry + text trimming + contentHash skip).
 *
 * @returns {Promise<{ data?: object | null, skipped?: boolean, error?: string, status?: number | null }>}
 */
export async function extractScholarship(text, options = {}) {
  const {
    prompt = EXTRACTION_PROMPT,
    contentHash = null,
    previousHash = null,
    ...llmOptions
  } = options;

  const trimmed = String(text || '').trim();
  if (!trimmed) {
    return { error: 'Cannot extract scholarship from empty text.' };
  }

  return callLlmJson({
    prompt,
    text: trimmed,
    schema: ScholarshipExtractionSchema,
    contentHash,
    previousHash,
    ...llmOptions,
  });
}
