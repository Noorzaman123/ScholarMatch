import { normalizeProfile, validateProfile } from '@shared/validation';
import { http } from './http.js';
import {
  STORAGE_KEYS,
  USE_MOCK,
  delay,
  getEmptyProfile,
  readJson,
  writeJson,
} from '../lib/mockStorage.js';

function requireMockUserId() {
  const userId = window.localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
  if (!userId) {
    throw new Error('You must be signed in to access your profile.');
  }
  return userId;
}

export async function getProfile() {
  if (!USE_MOCK) {
    const { data } = await http.get('/profile');
    return data.profile || getEmptyProfile();
  }

  await delay();
  const userId = requireMockUserId();
  const profiles = readJson(STORAGE_KEYS.PROFILES, {});
  return profiles[userId] || getEmptyProfile();
}

export async function updateProfile(profileData) {
  if (!USE_MOCK) {
    const { data } = await http.put('/profile', profileData);
    return data.profile;
  }

  await delay();
  const userId = requireMockUserId();
  const { valid, errors } = validateProfile(profileData);
  if (!valid) {
    const firstError = Object.values(errors)[0] || 'Invalid profile data.';
    const error = new Error(firstError);
    error.fields = errors;
    throw error;
  }

  const normalized = {
    ...normalizeProfile(profileData),
    updatedAt: new Date().toISOString(),
  };

  const profiles = readJson(STORAGE_KEYS.PROFILES, {});
  profiles[userId] = normalized;
  writeJson(STORAGE_KEYS.PROFILES, profiles);

  return normalized;
}
