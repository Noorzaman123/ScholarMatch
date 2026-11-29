import { describe, expect, it } from 'vitest';
import { contentHash } from '../hash.js';
import { planSync } from '../syncPlanner.js';

const NOW = new Date('2026-11-29T12:00:00Z');

describe('contentHash', () => {
  it('produces identical SHA-256 hashes regardless of object key order', () => {
    const a = {
      title: 'Gates Cambridge',
      criteria: { minGpa: 3.7, minIelts: 7.5, fields: null },
      levels: ['masters', 'phd'],
    };
    const b = {
      levels: ['masters', 'phd'],
      criteria: { fields: null, minIelts: 7.5, minGpa: 3.7 },
      title: 'Gates Cambridge',
    };

    const hashA = contentHash(a);
    const hashB = contentHash(b);

    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
    expect(hashA).toBe(hashB);
  });

  it('produces different hashes when content or array order changes', () => {
    const a = { title: 'Scholarship A', levels: ['masters', 'phd'] };
    const b = { title: 'Scholarship A', levels: ['phd', 'masters'] };
    const c = { title: 'Scholarship B', levels: ['masters', 'phd'] };

    expect(contentHash(a)).not.toBe(contentHash(b));
    expect(contentHash(a)).not.toBe(contentHash(c));
  });
});

describe('planSync', () => {
  it('routes new records toInsert, unchanged toTouch, and changed toUpdate', () => {
    const unchangedBase = {
      source: 'daad',
      externalId: 'epos-1',
      title: 'DAAD EPOS',
      deadline: '2027-02-01',
    };
    const changedBase = {
      source: 'chevening',
      externalId: 'chev-1',
      title: 'Chevening Old',
      deadline: '2027-01-15',
    };

    const existing = [
      {
        ...unchangedBase,
        contentHash: contentHash(unchangedBase),
        status: 'open',
      },
      {
        ...changedBase,
        contentHash: contentHash(changedBase),
        verifiedByHuman: false,
        status: 'open',
      },
    ];

    const incoming = [
      { ...unchangedBase },
      { ...changedBase, title: 'Chevening Updated' },
      {
        source: 'mext',
        externalId: 'mext-1',
        title: 'MEXT Scholarship',
        deadline: '2027-03-01',
      },
    ];

    const plan = planSync(existing, incoming, NOW, { fetchComplete: true });

    expect(plan.toTouch.map((x) => x.key)).toEqual(['daad::epos-1']);
    expect(plan.toUpdate.map((x) => x.key)).toEqual(['chevening::chev-1']);
    expect(plan.toInsert.map((x) => x.key)).toEqual(['mext::mext-1']);
    expect(plan.conflicts).toEqual([]);
    expect(plan.toMarkRemoved).toEqual([]);
    expect(plan.toMarkExpired).toEqual([]);
  });

  it('reports changed hash on verifiedByHuman record as a conflict instead of updating', () => {
    const verifiedBase = {
      source: 'gates',
      externalId: 'gates-1',
      title: 'Gates Cambridge (Verified)',
      deadline: '2027-01-10',
    };

    const existing = [
      {
        ...verifiedBase,
        contentHash: contentHash(verifiedBase),
        verifiedByHuman: true,
        status: 'open',
      },
    ];

    const incoming = [
      {
        ...verifiedBase,
        title: 'Gates Cambridge (Scraped Change)',
      },
    ];

    const plan = planSync(existing, incoming, NOW);

    expect(plan.toUpdate).toEqual([]);
    expect(plan.toTouch).toEqual([]);
    expect(plan.conflicts).toHaveLength(1);
    expect(plan.conflicts[0].key).toBe('gates::gates-1');
  });

  it('marks unseen records removed only when fetchComplete is true', () => {
    const existing = [
      {
        source: 'fulbright',
        externalId: 'fb-1',
        title: 'Fulbright',
        deadline: '2027-04-01',
        status: 'open',
      },
    ];

    const partialPlan = planSync(existing, [], NOW, { fetchComplete: false });
    expect(partialPlan.toMarkRemoved).toEqual([]);

    const completePlan = planSync(existing, [], NOW, { fetchComplete: true });
    expect(completePlan.toMarkRemoved).toHaveLength(1);
    expect(completePlan.toMarkRemoved[0].key).toBe('fulbright::fb-1');
  });

  it('marks records with deadline < now as expired', () => {
    const activePast = {
      source: 'rhodes',
      externalId: 'rh-1',
      title: 'Rhodes',
      deadline: '2026-11-28',
    };
    const alreadyExpired = {
      source: 'old',
      externalId: 'old-1',
      title: 'Already Expired',
      deadline: '2026-10-01',
      status: 'expired',
    };

    const existing = [
      {
        ...activePast,
        contentHash: contentHash(activePast),
        status: 'open',
      },
      {
        ...alreadyExpired,
        contentHash: contentHash(alreadyExpired),
      },
    ];

    const plan = planSync(existing, [{ ...activePast }], NOW, {
      fetchComplete: false,
    });

    expect(plan.toTouch).toHaveLength(1);
    expect(plan.toMarkExpired.map((x) => x.key)).toEqual(['rhodes::rh-1']);
  });
});
