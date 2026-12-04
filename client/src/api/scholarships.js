import { http } from './http.js';

const STUDY_LEVEL_TO_DEGREE = {
  bachelor: 'bachelors',
  master: 'masters',
  phd: 'phd',
  postdoc: 'postdoc',
};

const DEGREE_TO_STUDY_LEVEL = {
  bachelors: 'bachelor',
  masters: 'master',
  bachelor: 'bachelor',
  master: 'master',
  phd: 'phd',
  postdoc: 'postdoc',
};

function mapScholarshipToApi(payload) {
  if (!payload || 'studyLevels' in payload || 'destinationCountries' in payload) {
    return payload;
  }

  const levelsSource =
    Array.isArray(payload.levels) && payload.levels.length > 0
      ? payload.levels
      : payload.criteria?.degreeLevels;

  const studyLevels = Array.isArray(levelsSource)
    ? [...new Set(levelsSource.map((lvl) => DEGREE_TO_STUDY_LEVEL[lvl] || lvl))]
    : undefined;

  const destinationCountries = payload.country ? [payload.country] : undefined;
  const fullyFunded =
    payload.fundingType === 'full'
      ? true
      : payload.fundingType === 'partial'
        ? false
        : null;

  const minIelts = payload.criteria?.minIelts;
  const languageRequirements =
    minIelts !== null && minIelts !== undefined && minIelts !== ''
      ? [{ language: 'English', test: 'IELTS', minScore: String(minIelts) }]
      : [];

  return {
    title: payload.title,
    provider: payload.provider || null,
    description: payload.summary || null,
    sourceUrl: payload.sourceUrl,
    amount: payload.amount ?? null,
    currency: payload.currency ?? null,
    fullyFunded,
    deadline: payload.deadline ?? null,
    deadlineNote: payload.deadlineNote || null,
    studyLevels,
    fieldsOfStudy: payload.criteria?.fields ?? null,
    destinationCountries,
    eligibleNationalities: payload.criteria?.nationalities ?? null,
    minGpa: payload.criteria?.minGpa ?? null,
    languageRequirements,
    otherRequirements: payload.eligibilityText
      ? payload.eligibilityText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      : undefined,
    status: payload.status,
  };
}

function extractMinIelts(languageRequirements) {
  if (!Array.isArray(languageRequirements)) return null;
  for (const req of languageRequirements) {
    if (req?.test && /ielts/i.test(req.test) && req.minScore !== null && req.minScore !== undefined) {
      const match = String(req.minScore).match(/\d+(?:\.\d+)?/);
      if (match) {
        const score = Number(match[0]);
        if (!Number.isNaN(score) && score >= 0 && score <= 9) {
          return score;
        }
      }
    }
  }
  return null;
}

export function mapScholarshipFromApi(doc) {
  if (!doc) return null;

  const mappedLevels = Array.isArray(doc.studyLevels)
    ? doc.studyLevels.map((lvl) => STUDY_LEVEL_TO_DEGREE[lvl] || lvl)
    : null;

  const country =
    Array.isArray(doc.destinationCountries) && doc.destinationCountries.length > 0
      ? doc.destinationCountries[0]
      : null;

  const fundingType =
    doc.fullyFunded === true
      ? 'full'
      : doc.fullyFunded === false
        ? 'partial'
        : null;

  return {
    id: String(doc._id || doc.id),
    source: doc.source || null,
    externalId: doc.externalId || null,
    title: doc.title,
    provider: doc.provider ?? null,
    country,
    destinationCountries: doc.destinationCountries ?? null,
    levels: mappedLevels,
    fundingType,
    fullyFunded: doc.fullyFunded ?? null,
    applicationsOpen: doc.applicationsOpen ?? null,
    amount: doc.amount ?? null,
    currency: doc.currency ?? null,
    deadline: doc.deadline ? String(doc.deadline).slice(0, 10) : null,
    deadlineNote: doc.deadlineNote ?? null,
    status: doc.status || 'unverified',
    summary: doc.description ?? null,
    otherRequirements: doc.otherRequirements ?? null,
    languageRequirements: doc.languageRequirements ?? null,
    eligibilityText: Array.isArray(doc.otherRequirements)
      ? doc.otherRequirements.join('\n')
      : null,
    sourceUrl: doc.sourceUrl || null,
    attributionUrl: doc.attributionUrl || null,
    applicationUrl: doc.applicationUrl || null,
    lastVerified: doc.lastVerified ? String(doc.lastVerified).slice(0, 10) : null,
    lastFetchedAt: doc.lastFetchedAt ? String(doc.lastFetchedAt).slice(0, 10) : null,
    criteria: {
      minGpa: doc.minGpa ?? null,
      minIelts: extractMinIelts(doc.languageRequirements),
      degreeLevels: mappedLevels,
      fields: doc.fieldsOfStudy ?? null,
      nationalities: doc.eligibleNationalities ?? null,
    },
  };
}

export async function listScholarships(params = {}) {
  const { data } = await http.get('/scholarships', {
    params: {
      status: 'all',
      limit: 50,
      ...params,
    },
  });
  const items = Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.scholarships)
      ? data.scholarships
      : [];
  return items.map(mapScholarshipFromApi).filter(Boolean);
}

export async function getScholarshipById(id) {
  const { data } = await http.get(`/scholarships/${id}`);
  return mapScholarshipFromApi(data?.item || data?.scholarship);
}

export async function createScholarship(payload) {
  const { data } = await http.post('/scholarships', mapScholarshipToApi(payload));
  return mapScholarshipFromApi(data?.item || data?.scholarship);
}

export async function updateScholarship(id, updates) {
  const { data } = await http.put(`/scholarships/${id}`, mapScholarshipToApi(updates));
  return mapScholarshipFromApi(data?.item || data?.scholarship);
}

export async function deleteScholarship(id) {
  await http.delete(`/scholarships/${id}`);
}
