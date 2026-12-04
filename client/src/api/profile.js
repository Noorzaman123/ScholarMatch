import { EMPTY_PROFILE } from '@shared/constants';
import { http } from './http.js';

export async function getProfile() {
  const { data } = await http.get('/profile');
  return data.profile || { ...EMPTY_PROFILE };
}

export async function updateProfile(profileData) {
  const { data } = await http.put('/profile', profileData);
  return data.profile;
}
