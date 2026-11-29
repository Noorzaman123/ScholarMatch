import { http } from './http.js';
import { USE_MOCK, delay } from '../lib/mockStorage.js';

const ELIGIBILITY_SUMMARY = {
  eligible: 'You currently meet all evaluated requirements for this scholarship.',
  partial:
    'You meet some requirements, while other criteria are either missed (soft) or unconfirmed.',
  not_eligible:
    'At least one hard eligibility requirement is not currently met.',
  unknown:
    'Not enough profile or scholarship criteria are available to confirm eligibility yet.',
};

function buildMockExplanation({ scholarship, evaluation }) {
  const title = scholarship?.title || 'this scholarship';
  const met = evaluation?.met || [];
  const missing = evaluation?.missing || [];
  const unknown = evaluation?.unknown || [];
  const score = evaluation?.score ?? 0;

  const lines = [];
  lines.push(
    `For ${title}, your current rule-based match score is ${score}%. ${
      ELIGIBILITY_SUMMARY[evaluation?.eligibility] || ''
    }`.trim()
  );

  if (met.length > 0) {
    lines.push(
      `What works in your favour (${met.length}): ${met
        .map((m) => m.message)
        .join(' ')}`
    );
  }

  if (missing.length > 0) {
    lines.push(
      `Gaps or mismatches (${missing.length}): ${missing
        .map((m) => m.message)
        .join(' ')}`
    );
  }

  if (unknown.length > 0) {
    lines.push(
      `Items still to verify (${unknown.length}): ${unknown
        .map((u) => u.message)
        .join(' ')}`
    );
  }

  if (evaluation?.deadlineStatus === 'closing_soon') {
    lines.push(
      `Timing note: the sample deadline is closing soon (${evaluation.daysLeft} day(s) left).`
    );
  } else if (evaluation?.deadlineStatus === 'expired') {
    lines.push(
      'Timing note: this sample deadline has passed, so check the official site for the next intake.'
    );
  }

  return lines.join('\n\n');
}

/**
 * Generate a plain-language explanation from a deterministic matchEngine evaluation.
 * In mock mode, returns a templated explanation built strictly from met/missing/unknown lists.
 * Replaceable with the real backend endpoint when VITE_USE_MOCK=false.
 */
export async function explainMatch({ scholarship, evaluation, profile }) {
  if (!USE_MOCK) {
    const { data } = await http.post('/ai/explain-match', {
      scholarshipId: scholarship?.id,
      evaluation,
      profile,
    });
    return {
      explanation: data.explanation,
      isMock: false,
      disclaimer:
        data.disclaimer || 'Guide only — check the official site before applying.',
    };
  }

  await delay();
  return {
    explanation: buildMockExplanation({ scholarship, evaluation }),
    isMock: true,
    disclaimer: 'Guide only — check the official site before applying.',
  };
}
