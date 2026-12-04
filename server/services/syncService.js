import { Scholarship } from '../models/Scholarship.js';
import { extractScholarship } from './extractor.js';
import { fetchCheveningSource } from './sources/chevening.js';
import { fetchStudyQaSource } from './sources/studyqa.js';

export const DEFAULT_LLM_MIN_GAP_MS = 60000;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getLlmMinGapMs(env = process.env) {
  const raw = String(env.LLM_MIN_GAP_MS ?? '').trim();
  if (!raw) return DEFAULT_LLM_MIN_GAP_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_LLM_MIN_GAP_MS;
}

export function parseDeadlineDate(deadline) {
  if (!deadline) return null;
  if (deadline instanceof Date) {
    return Number.isNaN(deadline.getTime()) ? null : deadline;
  }
  const str = String(deadline).trim();
  if (!str) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T00:00:00.000Z` : str;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Determine scholarship status:
 * - "expired" if deadline exists and is in the past
 * - "active" if applicationsOpen is true
 * - otherwise "unverified"
 * Never sets "removed".
 */
export function resolveScholarshipStatus({ deadline, applicationsOpen, now = new Date() }) {
  const deadlineDate = parseDeadlineDate(deadline);
  if (deadlineDate && deadlineDate.getTime() < now.getTime()) {
    return 'expired';
  }
  if (applicationsOpen === true) {
    return 'active';
  }
  return 'unverified';
}

export const CHEVENING_SYNC_SOURCE = {
  name: 'chevening',
  fetch: async () => [await fetchCheveningSource()],
};

export const STUDYQA_SYNC_SOURCE = {
  name: 'studyqa',
  fetch: async () => await fetchStudyQaSource(),
};

export const DEFAULT_SYNC_SOURCES = [CHEVENING_SYNC_SOURCE, STUDYQA_SYNC_SOURCE];

/**
 * Sync a single fetched source record against MongoDB.
 */
export async function syncSingleRecord({
  sourceName,
  sourceData,
  ScholarshipModel = Scholarship,
  extractFn = extractScholarship,
  beforeExtract = null,
  afterExtract = null,
  validationRetryWaitMs = 0,
  now = new Date(),
  logger = console,
}) {
  const existing = await ScholarshipModel.findOne({
    source: sourceName,
    externalId: sourceData.externalId,
  });

  if (existing && existing.contentHash === sourceData.contentHash) {
    await ScholarshipModel.updateOne(
      { _id: existing._id },
      { $set: { lastFetchedAt: now, lastVerified: now } }
    );
    return { outcome: 'unchanged' };
  }

  const hasStructuredData = Boolean(sourceData.structuredData);
  const hasCodeOtherRequirements = Array.isArray(sourceData.otherRequirements);

  let extractedData;
  if (hasStructuredData) {
    extractedData = sourceData.structuredData;
  } else {
    const gapWaitMs = beforeExtract ? await beforeExtract() : 0;
    let extracted;
    try {
      extracted = await extractFn(sourceData.combinedText, {
        includeOtherRequirements: !hasCodeOtherRequirements,
        initialWaitMs: gapWaitMs,
        validationRetryWaitMs,
        logger,
      });
    } finally {
      if (afterExtract) afterExtract();
    }

    if (extracted?.error || !extracted?.data) {
      logger.error(
        `[sync] Extraction failed for ${sourceName}/${sourceData.externalId}: ${
          extracted?.error || 'Unknown extraction error'
        }`
      );
      return {
        outcome: 'failed',
        error: extracted?.error || 'Extraction returned no data',
      };
    }
    extractedData = extracted.data;
  }

  const deadlineDate = parseDeadlineDate(extractedData.deadline);
  const status = resolveScholarshipStatus({
    deadline: deadlineDate,
    applicationsOpen: extractedData.applicationsOpen,
    now,
  });

  const payload = {
    source: sourceName,
    externalId: sourceData.externalId,
    sourceUrl: sourceData.sourceUrl,
    attributionUrl: sourceData.attributionUrl ?? null,
    contentHash: sourceData.contentHash,
    lastFetchedAt: now,
    lastVerified: now,
    status,
    ...extractedData,
    provider: sourceData.provider ?? extractedData.provider ?? null,
    applicationUrl: sourceData.applicationUrl ?? extractedData.applicationUrl ?? null,
    eligibleNationalities:
      sourceData.eligibleNationalities ?? extractedData.eligibleNationalities ?? null,
    otherRequirements:
      hasCodeOtherRequirements
        ? sourceData.otherRequirements
        : (extractedData.otherRequirements ?? null),
    deadline: deadlineDate,
  };

  const saved = await ScholarshipModel.findOneAndUpdate(
    { source: sourceName, externalId: sourceData.externalId },
    { $set: payload },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  return { outcome: 'updated', document: saved };
}

/**
 * Run sync across the configured sources (Chevening only for now).
 * Paces consecutive AI extraction calls by LLM_MIN_GAP_MS (default 60000).
 * Unchanged records skip extraction and do not wait.
 */
export async function runSync({
  sources = DEFAULT_SYNC_SOURCES,
  ScholarshipModel = Scholarship,
  extractFn = extractScholarship,
  env = process.env,
  minGapMs = getLlmMinGapMs(env),
  sleepImpl = defaultSleep,
  nowMs = () => Date.now(),
  now = null,
  logger = console,
} = {}) {
  const summary = {
    fetched: 0,
    unchanged: 0,
    updated: 0,
    failed: 0,
  };

  let lastAiCallAt = null;

  async function beforeExtract() {
    if (lastAiCallAt !== null && minGapMs > 0) {
      const elapsed = nowMs() - lastAiCallAt;
      const waitMs = minGapMs - elapsed;
      if (waitMs > 0) {
        await sleepImpl(waitMs);
        return waitMs;
      }
    }
    return 0;
  }

  function afterExtract() {
    lastAiCallAt = nowMs();
  }

  for (const source of sources) {
    let records;
    try {
      records = await source.fetch();
    } catch (err) {
      summary.failed += 1;
      logger.error(`[sync] Source fetch/parse failed for ${source.name}: ${err.message}`);
      continue;
    }
    for (const sourceData of records) {
      summary.fetched += 1;
      const result = await syncSingleRecord({
        sourceName: source.name,
        sourceData,
        ScholarshipModel,
        extractFn,
        beforeExtract,
        afterExtract,
        validationRetryWaitMs: minGapMs,
        now: now ?? new Date(),
        logger,
      });
      summary[result.outcome] += 1;
    }
  }

  logger.log(
    `[sync] Summary: fetched=${summary.fetched} unchanged=${summary.unchanged} updated=${summary.updated} failed=${summary.failed}`
  );

  return summary;
}
