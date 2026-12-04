import { STUDY_LEVELS } from '../../models/Scholarship.js';
import { computeSourceContentHash } from '../../utils/html.js';
import { DEFAULT_USER_AGENT } from '../../utils/robots.js';
import { EXTRACTOR_VERSION } from '../extractor.js';

export const STUDYQA_API_BASE = 'https://studyqa.com/api/v1';
const VALID_LEVELS = new Set(STUDY_LEVELS);
const DEFAULT_DELAY_MS = 250;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapStudyLevels(levels) {
  if (!Array.isArray(levels) || levels.length === 0) return null;
  const mapped = [];
  for (const lvl of levels) {
    const lower = String(lvl || '').trim().toLowerCase();
    if (VALID_LEVELS.has(lower)) {
      mapped.push(lower);
    } else if (lower === 'mba') {
      mapped.push('master');
    }
  }
  const unique = [...new Set(mapped)];
  return unique.length > 0 ? unique : null;
}

function inferFullyFunded(coverage, combinedText = '') {
  if (Array.isArray(coverage) && coverage.length > 0) {
    const set = new Set(coverage.map((c) => String(c).toLowerCase()));
    if (set.has('tuition') && (set.has('accommodation') || set.has('stipend'))) {
      return true;
    }
    if (set.has('tuition') && set.size === 1) {
      return false;
    }
  }

  const text = String(combinedText || '');
  if (!text) return null;

  const hasLiving = /\b(?:living allowance|living expenses|stipend|accommodation)\b/i.test(text);
  const hasTuition = /\b(?:tuition|fee[- ]waiver|tuition fees)\b/i.test(text);

  if (/\b(?:fully[- ]funded|full scholarship)\b/i.test(text) || (hasTuition && hasLiving)) {
    return true;
  }
  if (/\b(?:partially\s+fund|partial\s+funding|fee[- ]waiver|tuition\s+waiver)\b/i.test(text) && !hasLiving) {
    return false;
  }
  return null;
}

export function extractMinGpa(text = '') {
  const match = String(text).match(
    /\b(?:minimum\s+|min\.?\s+|at least\s+)?(?:c?gpa|grade\s+point\s+average)\s*(?:of|:|>=|is|at least)?\s*([0-3]\.\d{1,2}|4\.0{1,2})\b/i
  );
  if (!match) return null;
  const val = Number(match[1]);
  return !Number.isNaN(val) && val > 0 && val <= 4.0 ? val : null;
}

export function extractLanguageRequirements(text = '') {
  const raw = String(text || '');
  if (!raw) return null;
  const reqs = [];

  const ieltsMatch = raw.match(/\bIELTS\b[^.;\n]{0,30}?\b([4-9](?:\.[05])?)\b/i);
  if (ieltsMatch) {
    reqs.push({ language: 'English', test: 'IELTS', minScore: ieltsMatch[1] });
  }

  const toeflMatch = raw.match(/\bTOEFL(?:\s*iBT)?\b[^.;\n]{0,30}?\b(\d{2,3})\b/i);
  if (toeflMatch) {
    const score = Number(toeflMatch[1]);
    if ((score >= 20 && score <= 120) || (score >= 310 && score <= 677)) {
      reqs.push({ language: 'English', test: 'TOEFL', minScore: String(score) });
    }
  }

  const jlptMatch = raw.match(/\bJLPT\s*(N[1-5])\b/i);
  if (jlptMatch) {
    reqs.push({ language: 'Japanese', test: 'JLPT', minScore: jlptMatch[1].toUpperCase() });
  }

  return reqs.length > 0 ? reqs : null;
}

const FIELD_PATTERNS = [
  [/\b(?:all research disciplines|all disciplines|all fields|all subject areas|any field of study)\b/i, 'any'],
  [/\b(?:computer science|game development)\b/i, 'Computer Science & Engineering'],
  [/\b(?:data science|artificial intelligence|machine learning)\b/i, 'Data Science & AI'],
  [/\b(?:faculty of engineering|electrical engineering|mechanical engineering)\b/i, 'Electrical & Mechanical Engineering'],
  [/\b(?:msc finance|business school|economics|finance)\b/i, 'Business, Finance & Economics'],
  [/\b(?:public policy|international relations)\b/i, 'Public Policy & International Relations'],
  [/\b(?:medicine|public health)\b/i, 'Medicine & Public Health'],
  [/\b(?:astrophysics|mathematics|physics)\b/i, 'Mathematics & Physics'],
  [/\b(?:environmental studies|sustainability)\b/i, 'Environmental & Sustainability Studies'],
  [/\b(?:fine art|arts and humanities)\b/i, 'Arts, Humanities & Design'],
];

export function extractFieldsOfStudy(text = '') {
  const raw = String(text || '');
  if (!raw) return null;
  const matched = [];
  for (const [rx, canonical] of FIELD_PATTERNS) {
    if (rx.test(raw)) {
      if (canonical === 'any') return ['any'];
      matched.push(canonical);
    }
  }
  const unique = [...new Set(matched)];
  return unique.length > 0 ? unique : null;
}

export function extractEligibleNationalities(text = '', eligibleCountriesNote = null) {
  if (eligibleCountriesNote) return null;
  const raw = String(text || '');
  if (!raw || /\b(?:non-g20|excluding)\b/i.test(raw)) return null;
  if (
    /\b(?:anywhere in the world|open to all nationalities|all nationalities|all countries|international and (?:home|domestic) students)\b/i.test(
      raw
    )
  ) {
    return ['all'];
  }
  return null;
}

function buildDescription(item) {
  const parts = [item.description, item.benefits]
    .map((p) => String(p || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join(' ').slice(0, 1000);
}

function buildOtherRequirements(item) {
  const reqs = [];
  if (item.eligible_countries_note) {
    reqs.push(`Eligible countries note: ${String(item.eligible_countries_note).trim()}`);
  }
  if (Array.isArray(item.coverage) && item.coverage.length > 0) {
    reqs.push(`Coverage: ${item.coverage.join(', ')}`);
  }
  if (item.benefits) {
    const cleanBenefits = String(item.benefits).replace(/\s+/g, ' ').trim();
    if (cleanBenefits && cleanBenefits !== String(item.description || '').trim()) {
      reqs.push(`Benefits: ${cleanBenefits.slice(0, 400)}`);
    }
  }
  if (item.how_to_apply) {
    const cleanHow = String(item.how_to_apply).replace(/\s+/g, ' ').trim();
    if (cleanHow) reqs.push(cleanHow.slice(0, 1200));
  }
  return reqs.length > 0 ? reqs : null;
}

async function fetchJson(url, { fetchImpl = globalThis.fetch, apiKey = '' } = {}) {
  const headers = {
    'User-Agent': DEFAULT_USER_AGENT,
    Accept: 'application/json',
  };
  if (apiKey) {
    headers['X-Api-Key'] = apiKey;
  }

  const res = await fetchImpl(url, { headers });
  if (!res.ok) {
    const err = new Error(`StudyQA API HTTP ${res.status} for ${url}`);
    err.status = res.status;
    throw err;
  }
  return await res.json();
}

/**
 * Fetch up to `limit` real scholarships from StudyQA's open API.
 * Keeps requests comfortably within the keyless 60 req/hr limit.
 */
export async function fetchStudyQaSource(options = {}) {
  const {
    limit = 30,
    delayMs = DEFAULT_DELAY_MS,
    apiKey = process.env.STUDYQA_API_KEY || '',
    extractorVersion = EXTRACTOR_VERSION,
    fetchImpl = globalThis.fetch,
    sleepImpl = defaultSleep,
  } = options;

  const listQueries = [
    `${STUDYQA_API_BASE}/scholarships?sort=deadline_upcoming&per_page=20&page=1`,
    `${STUDYQA_API_BASE}/scholarships?sort=popular&per_page=20&page=1`,
  ];

  const byId = new Map();
  for (const listUrl of listQueries) {
    const listRes = await fetchJson(listUrl, { fetchImpl, apiKey });
    for (const item of listRes?.data || []) {
      if (item?.id && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
      if (byId.size >= limit) break;
    }
    if (byId.size >= limit) break;
    if (delayMs > 0) await sleepImpl(delayMs);
  }

  const universityCountryCache = new Map();
  const records = [];

  for (const summary of [...byId.values()].slice(0, limit)) {
    if (delayMs > 0) await sleepImpl(delayMs);

    let detail = summary;
    try {
      const detailRes = await fetchJson(`${STUDYQA_API_BASE}/scholarships/${summary.id}`, {
        fetchImpl,
        apiKey,
      });
      if (detailRes?.data) {
        detail = detailRes.data;
      }
    } catch (err) {
      if (err?.status === 429) break;
    }

    let countryName = detail.provider_country?.name || null;
    const uniId = detail.university?.id;
    if (!countryName && uniId) {
      if (universityCountryCache.has(uniId)) {
        countryName = universityCountryCache.get(uniId);
      } else if (universityCountryCache.size < 12) {
        try {
          if (delayMs > 0) await sleepImpl(delayMs);
          const uniRes = await fetchJson(`${STUDYQA_API_BASE}/universities/${uniId}`, {
            fetchImpl,
            apiKey,
          });
          countryName = uniRes?.data?.country?.name || null;
        } catch {
          countryName = null;
        }
        universityCountryCache.set(uniId, countryName);
      }
    }

    const deadlineStr = detail.application_deadline?.date || null;
    const isEstimated = Boolean(detail.application_deadline?.estimated);
    const proseText = [
      detail.name,
      detail.description,
      detail.benefits,
      detail.how_to_apply,
    ]
      .filter(Boolean)
      .join(' ');
    const structuredData = {
      title: String(detail.name || '').trim() || `StudyQA Scholarship ${detail.id}`,
      provider: detail.university?.name || null,
      description: buildDescription(detail),
      applicationUrl: detail.official_url || detail.url || null,
      amount:
        detail.amount && typeof detail.amount.amount === 'number'
          ? detail.amount.amount
          : null,
      currency: detail.amount?.currency || null,
      fullyFunded: inferFullyFunded(detail.coverage, proseText),
      applicationsOpen: deadlineStr && !isEstimated ? true : null,
      deadline: deadlineStr,
      deadlineNote: detail.application_deadline?.note || null,
      studyLevels: mapStudyLevels(detail.levels),
      fieldsOfStudy: extractFieldsOfStudy(proseText),
      destinationCountries: countryName ? [countryName] : null,
      eligibleNationalities: extractEligibleNationalities(
        proseText,
        detail.eligible_countries_note
      ),
      minGpa: extractMinGpa(proseText),
      languageRequirements: extractLanguageRequirements(proseText),
      otherRequirements: buildOtherRequirements(detail),
    };

    const contentHash = computeSourceContentHash(
      [JSON.stringify(structuredData), detail.checked_at || ''],
      extractorVersion
    );

    records.push({
      externalId: String(detail.id),
      sourceUrl: detail.official_url || detail.url,
      attributionUrl: detail.url || null,
      provider: structuredData.provider,
      applicationUrl: structuredData.applicationUrl,
      eligibleNationalities: structuredData.eligibleNationalities,
      otherRequirements: structuredData.otherRequirements,
      structuredData,
      contentHash,
    });
  }

  return records;
}
