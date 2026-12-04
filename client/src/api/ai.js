import { http } from './http.js';

export async function explainMatch({ scholarship, evaluation, profile }) {
  const { data } = await http.post('/ai/explain-match', {
    scholarshipId: scholarship?.id,
    evaluation,
    profile,
  });
  return {
    explanation: data.explanation,
    isMock: false,
    cached: Boolean(data.cached),
    disclaimer:
      data.disclaimer || 'Guide only, check the official site before applying.',
  };
}
