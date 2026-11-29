import { http } from './http.js';
import {
  STORAGE_KEYS,
  USE_MOCK,
  delay,
  readJson,
  writeJson,
} from '../lib/mockStorage.js';

function requireMockUserId() {
  const userId = window.localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
  if (!userId) {
    throw new Error('You must be signed in to manage applications.');
  }
  return userId;
}

export async function listApplications() {
  if (!USE_MOCK) {
    const { data } = await http.get('/applications');
    return data.applications || [];
  }

  await delay();
  const userId = requireMockUserId();
  const all = readJson(STORAGE_KEYS.APPLICATIONS, {});
  return all[userId] || [];
}

export async function createApplication({ scholarshipId, status = 'saved', notes = '' }) {
  if (!USE_MOCK) {
    const { data } = await http.post('/applications', {
      scholarshipId,
      status,
      notes,
    });
    return data.application;
  }

  await delay();
  const userId = requireMockUserId();
  const all = readJson(STORAGE_KEYS.APPLICATIONS, {});
  const userApps = all[userId] || [];

  if (userApps.some((a) => a.scholarshipId === scholarshipId)) {
    throw new Error('Application already exists for this scholarship.');
  }

  const created = {
    id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scholarshipId,
    status,
    notes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  all[userId] = [created, ...userApps];
  writeJson(STORAGE_KEYS.APPLICATIONS, all);
  return created;
}

export async function updateApplication(id, updates) {
  if (!USE_MOCK) {
    const { data } = await http.patch(`/applications/${id}`, updates);
    return data.application;
  }

  await delay();
  const userId = requireMockUserId();
  const all = readJson(STORAGE_KEYS.APPLICATIONS, {});
  const userApps = all[userId] || [];
  const index = userApps.findIndex((a) => a.id === id);

  if (index === -1) {
    throw new Error('Application not found.');
  }

  const updated = {
    ...userApps[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  userApps[index] = updated;
  all[userId] = userApps;
  writeJson(STORAGE_KEYS.APPLICATIONS, all);
  return updated;
}

export async function deleteApplication(id) {
  if (!USE_MOCK) {
    await http.delete(`/applications/${id}`);
    return;
  }

  await delay();
  const userId = requireMockUserId();
  const all = readJson(STORAGE_KEYS.APPLICATIONS, {});
  const userApps = all[userId] || [];
  all[userId] = userApps.filter((a) => a.id !== id);
  writeJson(STORAGE_KEYS.APPLICATIONS, all);
}
