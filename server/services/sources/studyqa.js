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

function inferFullyFunded(coverage) {
  if (!Array.isArray(coverage) || coverage.length === 0) return null;
  const set = new Set(coverage.map((c) => String(c).toLowerCase()));
  if (set.has('tuition') && (set.has('accommodation') || set.has('stipend'))) {
    return true;
  }
  if (set.has('tuition') && set.size === 1) {
    return false;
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
  if (item.how_to_apply) {
    const cleanHow = String(item.how_to_apply).replace(/\s+/g, ' ').trim();
    if (cleanHow) reqs.push(cleanHow.slice(0, 600));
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
      fullyFunded: inferFullyFunded(detail.coverage),
      applicationsOpen: deadlineStr && !isEstimated ? true : null,
      deadline: deadlineStr,
      deadlineNote: detail.application_deadline?.note || null,
      studyLevels: mapStudyLevels(detail.levels),
      fieldsOfStudy: null,
      destinationCountries: countryName ? [countryName] : null,
      eligibleNationalities: null,
      minGpa: null,
      languageRequirements: null,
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
