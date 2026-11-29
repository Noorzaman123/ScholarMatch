import { describe, expect, it } from 'vitest';
import {
  getProfileCompleteness,
  normalizeProfile,
  validateProfile,
} from '../validation.js';
import { EMPTY_PROFILE } from '../constants.js';

const VALID_SAMPLE = {
  gpa: '3.75',
  degreeLevel: 'masters',
  fieldOfStudy: 'Computer Science & Engineering',
  targetCountries: ['Germany', 'United Kingdom'],
  nationality: 'Pakistan',
  ielts: '7.5',
  graduationYear: '2026',
  fundingNeeded: 'full',
};

describe('validateProfile', () => {
  it('accepts a valid complete profile', () => {
    const result = validateProfile(VALID_SAMPLE);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('allows optional IELTS to be blank or null', () => {
    const result = validateProfile({ ...VALID_SAMPLE, ielts: '' });
    expect(result.valid).toBe(true);
  });

  it('rejects out-of-range GPA and invalid IELTS half-steps', () => {
    const result = validateProfile({
      ...VALID_SAMPLE,
      gpa: 4.5,
      ielts: 7.3,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.gpa).toBeDefined();
    expect(result.errors.ielts).toBeDefined();
  });

  it('requires at least one target country and valid graduation year', () => {
    const result = validateProfile({
      ...VALID_SAMPLE,
      targetCountries: [],
      graduationYear: 1990,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.targetCountries).toBeDefined();
    expect(result.errors.graduationYear).toBeDefined();
  });
});

describe('normalizeProfile', () => {
  it('converts numeric strings and deduplicates target countries', () => {
    const normalized = normalizeProfile({
      ...VALID_SAMPLE,
      targetCountries: ['Germany', 'Germany', 'Canada'],
      ielts: '',
    });
    expect(normalized.gpa).toBe(3.75);
    expect(normalized.graduationYear).toBe(2026);
    expect(normalized.ielts).toBeNull();
    expect(normalized.targetCountries).toEqual(['Germany', 'Canada']);
  });
});

describe('getProfileCompleteness', () => {
  it('returns 0 for empty profile and 100 for complete profile', () => {
    expect(getProfileCompleteness(EMPTY_PROFILE)).toBe(0);
    expect(getProfileCompleteness(VALID_SAMPLE)).toBe(100);
  });
});
