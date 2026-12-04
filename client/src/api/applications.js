import { http } from './http.js';

export async function listApplications() {
  const { data } = await http.get('/applications');
  return data.applications || [];
}

export async function createApplication({ scholarshipId, status = 'saved', notes = '' }) {
  const { data } = await http.post('/applications', {
    scholarshipId,
    status,
    notes,
  });
  return data.application;
}

export async function updateApplication(id, updates) {
  const { data } = await http.patch(`/applications/${id}`, updates);
  return data.application;
}

export async function deleteApplication(id) {
  await http.delete(`/applications/${id}`);
}
