import { describe, expect, it } from 'vitest';
import { evaluateScholarship, rankScholarships } from '../matchEngine.js';

const NOW = new Date('2026-11-29T12:00:00Z');

const BASE_PROFILE = {
  gpa: 3.6,
  ielts: 7.5,
  degreeLevel: 'masters',
  fieldOfStudy: 'Computer Science & Engineering',
  nationality: 'Pakistan',
  targetCountries: ['United Kingdom', 'Germany'],
};

const FULL_SCHOLARSHIP = {
  id: 'gates-test',
  country: 'United Kingdom',
  deadline: '2027-01-10',
  criteria: {
    minGpa: 3.5,
    minIelts: 7.0,
    degreeLevels: ['masters', 'phd'],
    fields: ['Computer Science & Engineering', 'Data Science & AI'],
    nationalities: ['Pakistan', 'India', 'Kenya'],
  },
};

describe('evaluateScholarship', () => {
  it('marks eligible with score 100 when all criteria are met', () => {
    const result = evaluateScholarship(BASE_PROFILE, FULL_SCHOLARSHIP, NOW);

    expect(result.scholarshipId).toBe('gates-test');
    expect(result.eligibility).toBe('eligible');
    expect(result.score).toBe(100);
    expect(result.missing).toEqual([]);
    expect(result.unknown).toEqual([]);
    expect(result.met).toHaveLength(6);
    expect(result.met.some((m) => m.message.includes('GPA 3.6 meets the minimum 3.5'))).toBe(true);
    expect(result.deadlineStatus).toBe('open');
    expect(result.daysLeft).toBe(42);
  });

  it('marks not_eligible when one hard criterion fails', () => {
    const lowIeltsProfile = { ...BASE_PROFILE, ielts: 6.0 };
    const result = evaluateScholarship(lowIeltsProfile, FULL_SCHOLARSHIP, NOW);

    expect(result.eligibility).toBe('not_eligible');
    expect(result.missing).toHaveLength(1);
    expect(result.missing[0].criterion).toBe('minIelts');
    expect(result.missing[0].message).toContain('IELTS 6 is below the required 7');
    expect(result.score).toBe(85);
  });

  it('treats null scholarship criteria as unknown without counting as met or failed', () => {
    const partialScholarship = {
      id: 'partial-null',
      country: 'Germany',
      deadline: null,
      criteria: {
        minGpa: null,
        minIelts: null,
        degreeLevels: ['masters'],
        fields: null,
        nationalities: null,
      },
    };

    const result = evaluateScholarship(BASE_PROFILE, partialScholarship, NOW);

    expect(result.eligibility).toBe('partial');
    expect(result.missing).toEqual([]);
    expect(result.met.map((m) => m.criterion)).toEqual(['degreeLevels', 'targetCountry']);
    expect(result.unknown.map((u) => u.criterion)).toEqual([
      'minGpa',
      'minIelts',
      'nationalities',
      'fields',
    ]);
    // Only degreeLevels (20) + targetCountry (10) are known and both are met -> 100% of known criteria
    expect(result.score).toBe(100);
    expect(result.deadlineStatus).toBe('unknown');
    expect(result.daysLeft).toBeNull();
  });

  it('treats fields ["any"] or [] and nationalities ["all"] as matching any valid profile value', () => {
    const openScholarship = {
      id: 'open-all',
      country: 'Germany',
      deadline: '2026-12-20',
      criteria: {
        minGpa: 3.0,
        minIelts: 6.5,
        degreeLevels: ['masters'],
        fields: ['any'],
        nationalities: ['all'],
      },
    };

    const emptyFieldsScholarship = {
      ...openScholarship,
      id: 'open-empty-fields',
      criteria: {
        ...openScholarship.criteria,
        fields: [],
      },
    };

    const res1 = evaluateScholarship(BASE_PROFILE, openScholarship, NOW);
    const res2 = evaluateScholarship(BASE_PROFILE, emptyFieldsScholarship, NOW);

    expect(res1.eligibility).toBe('eligible');
    expect(res1.score).toBe(100);
    expect(res2.eligibility).toBe('eligible');
    expect(res2.score).toBe(100);
  });

  it('detects closing_soon (<= 14 days) and expired deadlines deterministically', () => {
    const closingSoon = {
      ...FULL_SCHOLARSHIP,
      id: 'closing-10d',
      deadline: '2026-12-09',
    };
    const closingToday = {
      ...FULL_SCHOLARSHIP,
      id: 'closing-0d',
      deadline: '2026-11-29',
    };
    const expired = {
      ...FULL_SCHOLARSHIP,
      id: 'expired-2d',
      deadline: '2026-11-27',
    };

    const soonRes = evaluateScholarship(BASE_PROFILE, closingSoon, NOW);
    const todayRes = evaluateScholarship(BASE_PROFILE, closingToday, NOW);
    const expRes = evaluateScholarship(BASE_PROFILE, expired, NOW);

    expect(soonRes.deadlineStatus).toBe('closing_soon');
    expect(soonRes.daysLeft).toBe(10);

    expect(todayRes.deadlineStatus).toBe('closing_soon');
    expect(todayRes.daysLeft).toBe(0);

    expect(expRes.deadlineStatus).toBe('expired');
    expect(expRes.daysLeft).toBe(-2);
  });

  it('handles an empty profile by marking all checks unknown with score 0', () => {
    const result = evaluateScholarship({}, FULL_SCHOLARSHIP, NOW);

    expect(result.eligibility).toBe('unknown');
    expect(result.score).toBe(0);
    expect(result.met).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.unknown).toHaveLength(6);
  });
});

describe('rankScholarships', () => {
  it('ranks best eligible matches first and puts expired scholarships last', () => {
    const scholarships = [
      {
        id: 'expired-perfect',
        country: 'United Kingdom',
        deadline: '2026-11-01',
        criteria: {
          minGpa: 3.0,
          minIelts: 6.5,
          degreeLevels: ['masters'],
          fields: ['any'],
          nationalities: ['all'],
        },
      },
      {
        id: 'not-eligible-open',
        country: 'United Kingdom',
        deadline: '2027-02-01',
        criteria: {
          minGpa: 3.95,
          minIelts: 7.0,
          degreeLevels: ['masters'],
          fields: ['any'],
          nationalities: ['all'],
        },
      },
      {
        id: 'partial-open',
        country: 'United Kingdom',
        deadline: '2027-01-15',
        criteria: {
          minGpa: 3.0,
          minIelts: null,
          degreeLevels: ['masters'],
          fields: ['any'],
          nationalities: ['all'],
        },
      },
      {
        id: 'eligible-open',
        country: 'Germany',
        deadline: '2026-12-10',
        criteria: {
          minGpa: 3.2,
          minIelts: 6.5,
          degreeLevels: ['masters'],
          fields: ['any'],
          nationalities: ['all'],
        },
      },
    ];

    const ranked = rankScholarships(BASE_PROFILE, scholarships, NOW);

    expect(ranked.map((r) => r.scholarshipId)).toEqual([
      'eligible-open',
      'partial-open',
      'not-eligible-open',
      'expired-perfect',
    ]);
    expect(ranked[ranked.length - 1].deadlineStatus).toBe('expired');
  });

  it('evaluates multi-select fundingNeeded preferences and ranks matching funding higher', () => {
    const profileWithFunding = {
      ...BASE_PROFILE,
      fundingNeeded: ['full', 'tuition_only'],
    };

    const fullMatch = { ...FULL_SCHOLARSHIP, id: 'full-match', fundingType: 'full' };
    const tuitionMatch = { ...FULL_SCHOLARSHIP, id: 'tuition-match', fundingType: 'tuition_only' };
    const partialMismatch = { ...FULL_SCHOLARSHIP, id: 'partial-mismatch', fundingType: 'partial' };
    const unknownFunding = { ...FULL_SCHOLARSHIP, id: 'unknown-funding', fundingType: null };

    const resFull = evaluateScholarship(profileWithFunding, fullMatch, NOW);
    const resTuition = evaluateScholarship(profileWithFunding, tuitionMatch, NOW);
    const resMismatch = evaluateScholarship(profileWithFunding, partialMismatch, NOW);
    const resUnknown = evaluateScholarship(profileWithFunding, unknownFunding, NOW);

    expect(resFull.eligibility).toBe('eligible');
    expect(resFull.met.some((m) => m.criterion === 'funding')).toBe(true);
    expect(resTuition.met.some((m) => m.criterion === 'funding')).toBe(true);

    expect(resMismatch.missing.some((m) => m.criterion === 'funding')).toBe(true);
    expect(resMismatch.eligibility).toBe('eligible');
    expect(resMismatch.score).toBeLessThan(resFull.score);

    expect(resUnknown.unknown.some((u) => u.criterion === 'funding')).toBe(true);
    expect(resUnknown.eligibility).toBe('eligible');

    const ranked = rankScholarships(
      profileWithFunding,
      [partialMismatch, unknownFunding, fullMatch],
      NOW
    );
    expect(ranked.map((r) => r.scholarshipId)).toEqual([
      'full-match',
      'unknown-funding',
      'partial-mismatch',
    ]);
  });

  it('treats "any" in fundingNeeded as matching any known fundingType', () => {
    const res = evaluateScholarship(
      { ...BASE_PROFILE, fundingNeeded: ['any'] },
      { ...FULL_SCHOLARSHIP, fundingType: 'partial' },
      NOW
    );
    expect(res.met.some((m) => m.criterion === 'funding')).toBe(true);
  });
});
