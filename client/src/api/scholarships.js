import scholarshipsData from '../mocks/scholarships.json';
import { http } from './http.js';
import {
  STORAGE_KEYS,
  USE_MOCK,
  delay,
  readJson,
  writeJson,
} from '../lib/mockStorage.js';

function getMockScholarships() {
  const stored = readJson(STORAGE_KEYS.SCHOLARSHIPS, null);
  if (Array.isArray(stored)) {
    return stored;
  }
  const initial = scholarshipsData.scholarships || [];
  writeJson(STORAGE_KEYS.SCHOLARSHIPS, initial);
  return initial;
}

export async function listScholarships(params = {}) {
  if (!USE_MOCK) {
    const { data } = await http.get('/scholarships', { params });
    return data.scholarships || [];
  }

  await delay();
  return getMockScholarships();
}

export async function getScholarshipById(id) {
  if (!USE_MOCK) {
    const { data } = await http.get(`/scholarships/${id}`);
    return data.scholarship;
  }

  await delay();
  const item = getMockScholarships().find((s) => s.id === id);
  if (!item) {
    throw new Error('Scholarship not found.');
  }
  return item;
}

export async function createScholarship(payload) {
  if (!USE_MOCK) {
    const { data } = await http.post('/scholarships', payload);
    return data.scholarship;
  }

  await delay();
  const list = getMockScholarships();
  const slugBase = String(payload.id || payload.title || 'scholarship')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const id = list.some((s) => s.id === slugBase)
    ? `${slugBase}-${Date.now().toString(36)}`
    : slugBase || `sch-${Date.now()}`;

  const created = {
    ...payload,
    id,
    lastVerified:
      payload.lastVerified || new Date().toISOString().slice(0, 10),
  };

  writeJson(STORAGE_KEYS.SCHOLARSHIPS, [created, ...list]);
  return created;
}

export async function updateScholarship(id, updates) {
  if (!USE_MOCK) {
    const { data } = await http.put(`/scholarships/${id}`, updates);
    return data.scholarship;
  }

  await delay();
  const list = getMockScholarships();
  const index = list.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new Error('Scholarship not found.');
  }

  const updated = {
    ...list[index],
    ...updates,
    id,
  };
  list[index] = updated;
  writeJson(STORAGE_KEYS.SCHOLARSHIPS, list);
  return updated;
}

export async function deleteScholarship(id) {
  if (!USE_MOCK) {
    await http.delete(`/scholarships/${id}`);
    return;
  }

  await delay();
  const list = getMockScholarships();
  const next = list.filter((s) => s.id !== id);
  window.localStorage.setItem(STORAGE_KEYS.SCHOLARSHIPS, JSON.stringify(next));
}
