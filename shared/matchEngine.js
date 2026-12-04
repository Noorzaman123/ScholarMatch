import { DEGREE_LEVELS, FUNDING_TYPES } from './constants.js';

const MS_PER_DAY = 86_400_000;
const CLOSING_SOON_DAYS = 14;

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((item) => [item.value, item.label])
);
const FUNDING_LABELS = Object.fromEntries(
  FUNDING_TYPES.map((item) => [item.value, item.label])
);

/**
 * Criterion weights used to compute a 0-100 weighted share of known criteria met.
 * Hard criteria (minGpa, minIelts, degreeLevels, nationalities) cause "not_eligible" on failure.
 * Soft criteria (fields, targetCountry) adjust score without forcing "not_eligible".
 */
const WEIGHTS = {
  minGpa: 25,
  minIelts: 15,
  degreeLevels: 20,
  nationalities: 20,
  fields: 10,
  targetCountry: 10,
  funding: 10,
};

const HARD_CRITERIA = new Set([
  'minGpa',
  'minIelts',
  'degreeLevels',
  'nationalities',
]);

const ELIGIBILITY_RANK = {
  eligible: 0,
  partial: 1,
  unknown: 2,
  not_eligible: 3,
};

function hasValue(val) {
  return val !== undefined && val !== null && String(val).trim() !== '';
}

function normalizeText(val) {
  return String(val || '').trim().toLowerCase();
}

function normalizeFundingPreferences(fundingNeeded) {
  if (Array.isArray(fundingNeeded)) {
    return [...new Set(fundingNeeded.map(normalizeText).filter(Boolean))];
  }
  if (typeof fundingNeeded === 'string' && fundingNeeded.trim()) {
    return [normalizeText(fundingNeeded)];
  }
  return [];
}

/**
 * Check whether a scholarship's fundingType matches a student's selected funding preferences.
 * Returns null if student preference is empty or scholarship fundingType is unknown.
 */
export function matchesFundingPreference(fundingNeeded, scholarshipFundingType) {
  const prefs = normalizeFundingPreferences(fundingNeeded);
  if (prefs.length === 0) return null;
  if (!hasValue(scholarshipFundingType)) return null;
  if (prefs.includes('any')) return true;

  return prefs.includes(normalizeText(scholarshipFundingType));
}

function formatDegree(value) {
  return DEGREE_LABELS[value] || value;
}

function formatFunding(value) {
  return FUNDING_LABELS[value] || value;
}

/**
 * Convert a Date, timestamp, or ISO date string to UTC midnight milliseconds.
 * Returns null if invalid.
 */
function toUtcMidnightMs(input) {
  if (input === null || input === undefined || input === '') return null;

  if (typeof input === 'string') {
    const dateOnlyMatch = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]) - 1;
      const day = Number(dateOnlyMatch[3]);
      return Date.UTC(year, month, day);
    }
  }

  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;

  return Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );
}

/**
 * Compute deadline status and days remaining relative to `now`.
 */
function evaluateDeadline(deadline, now) {
  const deadlineMs = toUtcMidnightMs(deadline);
  const nowMs = toUtcMidnightMs(now);

  if (deadlineMs === null || nowMs === null) {
    return { deadlineStatus: 'unknown', daysLeft: null };
  }

  const daysLeft = Math.round((deadlineMs - nowMs) / MS_PER_DAY);
  if (daysLeft < 0) {
    return { deadlineStatus: 'expired', daysLeft };
  }
  if (daysLeft <= CLOSING_SOON_DAYS) {
    return { deadlineStatus: 'closing_soon', daysLeft };
  }
  return { deadlineStatus: 'open', daysLeft };
}

function isAnyKeyword(arr) {
  return (
    arr.length === 0 ||
    arr.some((item) => {
      const norm = normalizeText(item);
      return norm === 'any' || norm === 'all';
    })
  );
}

function matchesTargetCountry(targetCountries, scholarshipCountry) {
  if (!hasValue(scholarshipCountry)) return null;
  if (!Array.isArray(targetCountries) || targetCountries.length === 0) {
    return null;
  }

  const normCountry = normalizeText(scholarshipCountry);
  const normTargets = targetCountries.map(normalizeText);

  if (normTargets.includes(normCountry)) return true;

  // Treat "Global / Multiple" or "European Union (Multi-country)" sensibly when selected
  if (
    normCountry.includes('european union') &&
    normTargets.some((t) =>
      ['germany', 'france', 'netherlands'].includes(t)
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Evaluate a single scholarship against a student profile using deterministic rules.
 * Pure function with no I/O; pass `now` for deterministic deadline evaluation.
 *
 * @param {object} profile - Student profile fields
 * @param {object} scholarship - Scholarship object with `id`, `deadline`, `country`, `criteria`
 * @param {Date|string|number} [now=new Date()] - Reference date for deadline comparison
 * @returns {{
 *   scholarshipId: string,
 *   score: number,
 *   eligibility: "eligible" | "partial" | "not_eligible" | "unknown",
 *   met: Array<{criterion: string, message: string}>,
 *   missing: Array<{criterion: string, message: string}>,
 *   unknown: Array<{criterion: string, message: string}>,
 *   deadlineStatus: "open" | "closing_soon" | "expired" | "unknown",
 *   daysLeft: number | null
 * }}
 */
export function evaluateScholarship(profile = {}, scholarship = {}, now = new Date()) {
  const safeProfile = profile || {};
  const criteria = scholarship?.criteria || {};

  const met = [];
  const missing = [];
  const unknown = [];

  let knownWeight = 0;
  let metWeight = 0;

  const record = (bucket, criterion, message) => {
    const entry = { criterion, message };
    if (bucket === 'met') {
      met.push(entry);
      knownWeight += WEIGHTS[criterion];
      metWeight += WEIGHTS[criterion];
    } else if (bucket === 'missing') {
      missing.push(entry);
      knownWeight += WEIGHTS[criterion];
    } else {
      unknown.push(entry);
    }
  };

  // 1. Minimum GPA (hard)
  if (criteria.minGpa === null || criteria.minGpa === undefined) {
    record('unknown', 'minGpa', 'Minimum GPA requirement is not specified.');
  } else if (!hasValue(safeProfile.gpa) || Number.isNaN(Number(safeProfile.gpa))) {
    record(
      'unknown',
      'minGpa',
      `Add your GPA to check against the minimum ${criteria.minGpa} requirement.`
    );
  } else {
    const studentGpa = Number(safeProfile.gpa);
    const minGpa = Number(criteria.minGpa);
    if (studentGpa >= minGpa) {
      record(
        'met',
        'minGpa',
        `Your GPA ${studentGpa} meets the minimum ${minGpa}.`
      );
    } else {
      record(
        'missing',
        'minGpa',
        `Your GPA ${studentGpa} is below the required minimum ${minGpa}.`
      );
    }
  }

  // 2. Minimum IELTS (hard)
  if (criteria.minIelts === null || criteria.minIelts === undefined) {
    record('unknown', 'minIelts', 'Minimum IELTS requirement is not specified.');
  } else if (!hasValue(safeProfile.ielts) || Number.isNaN(Number(safeProfile.ielts))) {
    record(
      'unknown',
      'minIelts',
      `Add your IELTS score to check against the required ${criteria.minIelts}.`
    );
  } else {
    const studentIelts = Number(safeProfile.ielts);
    const minIelts = Number(criteria.minIelts);
    if (studentIelts >= minIelts) {
      record(
        'met',
        'minIelts',
        `Your IELTS ${studentIelts} meets the required ${minIelts}.`
      );
    } else {
      record(
        'missing',
        'minIelts',
        `IELTS ${studentIelts} is below the required ${minIelts}.`
      );
    }
  }

  // 3. Degree levels (hard)
  const rawDegrees = criteria.degreeLevels;
  if (rawDegrees === null || rawDegrees === undefined) {
    record('unknown', 'degreeLevels', 'Eligible degree levels are not specified.');
  } else if (!hasValue(safeProfile.degreeLevel)) {
    record(
      'unknown',
      'degreeLevels',
      'Select your target degree level to verify degree eligibility.'
    );
  } else if (Array.isArray(rawDegrees) && isAnyKeyword(rawDegrees)) {
    record(
      'met',
      'degreeLevels',
      `Your target degree (${formatDegree(safeProfile.degreeLevel)}) is accepted (open to any degree level).`
    );
  } else if (Array.isArray(rawDegrees)) {
    const normTarget = normalizeText(safeProfile.degreeLevel);
    const allowed = rawDegrees.map(normalizeText);
    if (allowed.includes(normTarget)) {
      record(
        'met',
        'degreeLevels',
        `Your target degree (${formatDegree(safeProfile.degreeLevel)}) is eligible.`
      );
    } else {
      const allowedLabels = rawDegrees.map(formatDegree).join(', ');
      record(
        'missing',
        'degreeLevels',
        `Your target degree (${formatDegree(safeProfile.degreeLevel)}) is not in the eligible levels (${allowedLabels}).`
      );
    }
  } else {
    record('unknown', 'degreeLevels', 'Eligible degree levels are not specified.');
  }

  // 4. Nationalities (hard)
  const rawNationalities = criteria.nationalities;
  if (rawNationalities === null || rawNationalities === undefined) {
    record(
      'unknown',
      'nationalities',
      'Eligible nationalities are not specified or depend on country quotas.'
    );
  } else if (!hasValue(safeProfile.nationality)) {
    record(
      'unknown',
      'nationalities',
      'Add your nationality to verify citizenship eligibility.'
    );
  } else if (Array.isArray(rawNationalities) && isAnyKeyword(rawNationalities)) {
    record(
      'met',
      'nationalities',
      `Open to all nationalities (includes ${safeProfile.nationality}).`
    );
  } else if (Array.isArray(rawNationalities)) {
    const normNat = normalizeText(safeProfile.nationality);
    const allowedNats = rawNationalities.map(normalizeText);
    if (allowedNats.includes(normNat)) {
      record(
        'met',
        'nationalities',
        `Your nationality (${safeProfile.nationality}) is eligible.`
      );
    } else {
      record(
        'missing',
        'nationalities',
        `Your nationality (${safeProfile.nationality}) is not listed among eligible countries.`
      );
    }
  } else {
    record('unknown', 'nationalities', 'Eligible nationalities are not specified.');
  }

  // 5. Fields of study (soft)
  const rawFields = criteria.fields;
  if (rawFields === null || rawFields === undefined) {
    record('unknown', 'fields', 'Eligible fields of study are not specified.');
  } else if (!hasValue(safeProfile.fieldOfStudy)) {
    record(
      'unknown',
      'fields',
      'Add your field of study to check subject alignment.'
    );
  } else if (Array.isArray(rawFields) && isAnyKeyword(rawFields)) {
    record(
      'met',
      'fields',
      `Open to all fields of study (includes ${safeProfile.fieldOfStudy}).`
    );
  } else if (Array.isArray(rawFields)) {
    const normField = normalizeText(safeProfile.fieldOfStudy);
    const allowedFields = rawFields.map(normalizeText);
    if (
      normField === 'all fields / interdisciplinary' ||
      allowedFields.includes(normField)
    ) {
      record(
        'met',
        'fields',
        `Your field (${safeProfile.fieldOfStudy}) is eligible.`
      );
    } else {
      record(
        'missing',
        'fields',
        `Your field (${safeProfile.fieldOfStudy}) is outside the listed priority fields.`
      );
    }
  } else {
    record('unknown', 'fields', 'Eligible fields of study are not specified.');
  }

  // 6. Target-country preference (soft factor)
  const countryMatch = matchesTargetCountry(
    safeProfile.targetCountries,
    scholarship?.country
  );
  if (countryMatch === null) {
    record(
      'unknown',
      'targetCountry',
      'Select target countries in your profile to match destination preference.'
    );
  } else if (countryMatch) {
    record(
      'met',
      'targetCountry',
      `Study country (${scholarship.country}) matches your target countries.`
    );
  } else {
    record(
      'missing',
      'targetCountry',
      `Study country (${scholarship.country}) is not in your selected target countries.`
    );
  }

  // 7. Funding preference (soft factor when student specified fundingNeeded)
  const fundingPrefs = normalizeFundingPreferences(safeProfile.fundingNeeded);
  if (fundingPrefs.length > 0) {
    const fundingMatch = matchesFundingPreference(
      fundingPrefs,
      scholarship?.fundingType
    );
    if (fundingMatch === null) {
      record(
        'unknown',
        'funding',
        'Funding coverage is not specified.'
      );
    } else if (fundingMatch) {
      record(
        'met',
        'funding',
        `Funding (${formatFunding(scholarship.fundingType)}) matches your funding preferences.`
      );
    } else {
      record(
        'missing',
        'funding',
        `Funding (${formatFunding(scholarship.fundingType)}) does not match your selected funding preferences.`
      );
    }
  }

  const score = knownWeight > 0 ? Math.round((metWeight / knownWeight) * 100) : 0;

  // Determine overall eligibility
  const hasHardFailure = missing.some((item) => HARD_CRITERIA.has(item.criterion));
  const hasSoftScholarshipFailure = missing.some(
    (item) => item.criterion === 'fields'
  );
  const hasUnknownScholarshipCriterion = unknown.some(
    (item) => item.criterion !== 'targetCountry' && item.criterion !== 'funding'
  );

  let eligibility;
  if (hasHardFailure) {
    eligibility = 'not_eligible';
  } else if (met.length === 0 && missing.length === 0) {
    eligibility = 'unknown';
  } else if (hasSoftScholarshipFailure || hasUnknownScholarshipCriterion) {
    eligibility = 'partial';
  } else {
    eligibility = 'eligible';
  }

  const { deadlineStatus, daysLeft } = evaluateDeadline(
    scholarship?.deadline ?? null,
    now
  );

  return {
    scholarshipId: scholarship?.id || '',
    score,
    eligibility,
    met,
    missing,
    unknown,
    deadlineStatus,
    daysLeft,
  };
}

/**
 * Evaluate and rank scholarships for a student profile.
 * Best matches appear first; expired scholarships are always placed last.
 *
 * @param {object} profile - Student profile
 * @param {Array<object>} scholarships - List of scholarship records
 * @param {Date|string|number} [now=new Date()] - Reference date for deterministic evaluation
 * @returns {Array<ReturnType<typeof evaluateScholarship>>}
 */
export function rankScholarships(profile = {}, scholarships = [], now = new Date()) {
  if (!Array.isArray(scholarships)) return [];

  const results = scholarships.map((scholarship) =>
    evaluateScholarship(profile, scholarship, now)
  );

  return results.sort((a, b) => {
    const aExpired = a.deadlineStatus === 'expired' ? 1 : 0;
    const bExpired = b.deadlineStatus === 'expired' ? 1 : 0;
    if (aExpired !== bExpired) return aExpired - bExpired;

    const aRank = ELIGIBILITY_RANK[a.eligibility] ?? 99;
    const bRank = ELIGIBILITY_RANK[b.eligibility] ?? 99;
    if (aRank !== bRank) return aRank - bRank;

    if (b.score !== a.score) return b.score - a.score;

    if (b.met.length !== a.met.length) return b.met.length - a.met.length;
    if (a.missing.length !== b.missing.length) {
      return a.missing.length - b.missing.length;
    }

    // Earlier active deadline first when both have numeric daysLeft
    if (a.daysLeft !== null && b.daysLeft !== null && a.daysLeft !== b.daysLeft) {
      return a.daysLeft - b.daysLeft;
    }
    if (a.daysLeft !== null && b.daysLeft === null) return -1;
    if (a.daysLeft === null && b.daysLeft !== null) return 1;

    return String(a.scholarshipId).localeCompare(String(b.scholarshipId));
  });
}
