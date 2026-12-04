import { TOKEN_STORAGE_KEY } from '../lib/authStorage.js';
import { http } from './http.js';

export async function login({ email, password }) {
  const { data } = await http.post('/auth/login', { email, password });
  if (data?.token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
  }
  return data.user;
}

export async function register({ name, email, password }) {
  const { data } = await http.post('/auth/register', { name, email, password });
  if (data?.token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
  }
  return data.user;
}

export async function logout() {
  try {
    await http.post('/auth/logout');
  } finally {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function getCurrentUser() {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) return null;
  try {
    const { data } = await http.get('/auth/me');
    return data.user || null;
  } catch {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
}
