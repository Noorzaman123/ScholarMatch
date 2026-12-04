import { DEGREE_LEVELS, FUNDING_TYPES } from './constants.js';

const VALID_DEGREES = new Set(DEGREE_LEVELS.map((d) => d.value));
const VALID_FUNDING = new Set(FUNDING_TYPES.map((f) => f.value));

function toFundingArray(value) {
  if (Array.isArray(value)) {
    return [...new Set(value.map((v) => String(v || '').trim()).filter(Boolean))];
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }
  return [];
}

/**
 * Validate student profile form data.
 * Returns { valid: boolean, errors: Record<string, string> }.
 */
export function validateProfile(profile = {}) {
  const errors = {};

  if (profile.gpa === '' || profile.gpa === null || profile.gpa === undefined) {
    errors.gpa = 'GPA is required (use 0.0–4.0 scale).';
  } else {
    const gpa = Number(profile.gpa);
    if (Number.isNaN(gpa) || gpa < 0 || gpa > 4.0) {
      errors.gpa = 'GPA must be a number between 0.0 and 4.0.';
    }
  }

  if (!profile.degreeLevel || !VALID_DEGREES.has(profile.degreeLevel)) {
    errors.degreeLevel = 'Select a target degree level.';
  }

  if (!profile.fieldOfStudy || !String(profile.fieldOfStudy).trim()) {
    errors.fieldOfStudy = 'Field of study is required.';
  }

  if (!Array.isArray(profile.targetCountries) || profile.targetCountries.length === 0) {
    errors.targetCountries = 'Select at least one target country.';
  }

  if (!profile.nationality || !String(profile.nationality).trim()) {
    errors.nationality = 'Nationality is required.';
  }

  if (profile.ielts !== '' && profile.ielts !== null && profile.ielts !== undefined) {
    const ielts = Number(profile.ielts);
    const isHalfStep = Math.round(ielts * 2) === ielts * 2;
    if (Number.isNaN(ielts) || ielts < 0 || ielts > 9.0 || !isHalfStep) {
      errors.ielts = 'IELTS must be between 0.0 and 9.0 in 0.5 increments.';
    }
  }

  if (
    profile.graduationYear === '' ||
    profile.graduationYear === null ||
    profile.graduationYear === undefined
  ) {
    errors.graduationYear = 'Graduation year is required.';
  } else {
    const year = Number(profile.graduationYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2040) {
      errors.graduationYear = 'Graduation year must be an integer between 2000 and 2040.';
    }
  }

  const fundingValues = toFundingArray(profile.fundingNeeded);
  if (
    fundingValues.length === 0 ||
    fundingValues.some((val) => !VALID_FUNDING.has(val))
  ) {
    errors.fundingNeeded = 'Select at least one funding preference.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Normalize profile values before persisting (numeric types or null where optional).
 */
export function normalizeProfile(profile = {}) {
  const hasIelts =
    profile.ielts !== '' && profile.ielts !== null && profile.ielts !== undefined;
  const hasGpa =
    profile.gpa !== '' && profile.gpa !== null && profile.gpa !== undefined;
  const hasGradYear =
    profile.graduationYear !== '' &&
    profile.graduationYear !== null &&
    profile.graduationYear !== undefined;

  return {
    gpa: hasGpa ? Number(Number(profile.gpa).toFixed(2)) : null,
    degreeLevel: profile.degreeLevel || '',
    fieldOfStudy: String(profile.fieldOfStudy || '').trim(),
    targetCountries: Array.isArray(profile.targetCountries)
      ? [...new Set(profile.targetCountries.filter(Boolean))]
      : [],
    nationality: String(profile.nationality || '').trim(),
    ielts: hasIelts ? Number(profile.ielts) : null,
    graduationYear: hasGradYear ? Number(profile.graduationYear) : null,
    fundingNeeded: toFundingArray(profile.fundingNeeded).filter((v) =>
      VALID_FUNDING.has(v)
    ),
  };
}

/**
 * Compute completion percentage (0-100) across the 8 profile fields.
 */
export function getProfileCompleteness(profile) {
  if (!profile) return 0;
  const checks = [
    profile.gpa !== '' && profile.gpa !== null && profile.gpa !== undefined,
    Boolean(profile.degreeLevel),
    Boolean(profile.fieldOfStudy && String(profile.fieldOfStudy).trim()),
    Array.isArray(profile.targetCountries) && profile.targetCountries.length > 0,
    Boolean(profile.nationality && String(profile.nationality).trim()),
    profile.ielts !== '' && profile.ielts !== null && profile.ielts !== undefined,
    profile.graduationYear !== '' &&
      profile.graduationYear !== null &&
      profile.graduationYear !== undefined,
    Array.isArray(profile.fundingNeeded)
      ? profile.fundingNeeded.length > 0
      : Boolean(profile.fundingNeeded),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}
