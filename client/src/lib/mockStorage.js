import { EMPTY_PROFILE, ROLES } from '@shared/constants';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
export const MOCK_LATENCY_MS = 300;

export const STORAGE_KEYS = {
  USERS: 'sm_mock_users',
  CURRENT_USER_ID: 'sm_mock_current_user_id',
  TOKEN: 'sm_auth_token',
  PROFILES: 'sm_mock_profiles',
  APPLICATIONS: 'sm_mock_applications',
  SCHOLARSHIPS: 'sm_mock_scholarships',
};

const SEEDED_ADMIN = {
  id: 'user-admin-demo',
  name: 'Demo Admin',
  email: 'admin@demo.com',
  password: 'admin123',
  role: ROLES.ADMIN,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function delay(ms = MOCK_LATENCY_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

/**
 * Ensure the seeded demo admin exists in mock localStorage.
 * Registered users are always created with role "student".
 */
export function getMockUsers() {
  const users = readJson(STORAGE_KEYS.USERS, []);
  const hasAdmin = users.some(
    (u) => u.email.toLowerCase() === SEEDED_ADMIN.email.toLowerCase()
  );
  if (!hasAdmin) {
    const seeded = [SEEDED_ADMIN, ...users];
    writeJson(STORAGE_KEYS.USERS, seeded);
    return seeded;
  }
  return users;
}

export function getEmptyProfile() {
  return { ...EMPTY_PROFILE, targetCountries: [] };
}
