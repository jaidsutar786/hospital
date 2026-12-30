import api from './api';

export async function getPlatformOverview() {
  const { data } = await api.get('/platform/overview/');
  return data;
}

export async function getPlatformHospitals(status = 'all') {
  const { data } = await api.get('/platform/hospitals/', { params: { status } });
  return data;
}

export async function updateHospitalStatus(hospitalId, action, note = '') {
  const { data } = await api.post(`/platform/hospitals/${hospitalId}/action/`, { action, note });
  return data;
}

export async function getPlatformUsers(search = '', filters = {}) {
  const { data } = await api.get('/platform/users/', {
    params: { search, ...filters },
  });
  return data;
}

export async function updatePlatformUser(profileId, values) {
  const { data } = await api.patch(`/platform/users/${profileId}/`, values);
  return data;
}

export async function getHospitalApplications() {
  const { data } = await api.get('/hospitals/applications/');
  return data;
}

export async function submitHospitalApplication(values) {
  const { data } = await api.post('/hospitals/applications/', values);
  return data;
}
