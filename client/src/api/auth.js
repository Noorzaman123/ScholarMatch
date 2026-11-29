import { ROLES } from '@shared/constants';
import { http } from './http.js';
import {
  STORAGE_KEYS,
  USE_MOCK,
  delay,
  getMockUsers,
  sanitizeUser,
  writeJson,
} from '../lib/mockStorage.js';

export async function login({ email, password }) {
  if (!USE_MOCK) {
    const { data } = await http.post('/auth/login', { email, password });
    if (data?.token) {
      window.localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
    }
    return data.user;
  }

  await delay();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const users = getMockUsers();
  const match = users.find(
    (u) =>
      u.email.toLowerCase() === normalizedEmail && u.password === String(password)
  );

  if (!match) {
    throw new Error('Invalid email or password.');
  }

  window.localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, match.id);
  window.localStorage.setItem(STORAGE_KEYS.TOKEN, `mock-token-${match.id}`);
  return sanitizeUser(match);
}

export async function register({ name, email, password }) {
  if (!USE_MOCK) {
    const { data } = await http.post('/auth/register', { name, email, password });
    if (data?.token) {
      window.localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
    }
    return data.user;
  }

  await delay();
  const trimmedName = String(name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!trimmedName) {
    throw new Error('Full name is required.');
  }
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Enter a valid email address.');
  }
  if (!password || String(password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const users = getMockUsers();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  // First registered user (and all self-registered users) in mock mode is a student.
  const newUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmedName,
    email: normalizedEmail,
    password: String(password),
    role: ROLES.STUDENT,
    createdAt: new Date().toISOString(),
  };

  writeJson(STORAGE_KEYS.USERS, [...users, newUser]);
  window.localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, newUser.id);
  window.localStorage.setItem(STORAGE_KEYS.TOKEN, `mock-token-${newUser.id}`);

  return sanitizeUser(newUser);
}

export async function logout() {
  if (!USE_MOCK) {
    try {
      await http.post('/auth/logout');
    } finally {
      window.localStorage.removeItem(STORAGE_KEYS.TOKEN);
    }
    return;
  }

  await delay(150);
  window.localStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID);
  window.localStorage.removeItem(STORAGE_KEYS.TOKEN);
}

export async function getCurrentUser() {
  if (!USE_MOCK) {
    const token = window.localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) return null;
    try {
      const { data } = await http.get('/auth/me');
      return data.user || null;
    } catch {
      window.localStorage.removeItem(STORAGE_KEYS.TOKEN);
      return null;
    }
  }

  await delay(150);
  const currentId = window.localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
  if (!currentId) return null;
  const users = getMockUsers();
  const user = users.find((u) => u.id === currentId);
  return sanitizeUser(user || null);
}
