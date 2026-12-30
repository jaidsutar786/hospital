import api from './api';

export async function getVisits(params = {}) {
  const { data } = await api.get('/visits/', { params });
  return data;
}

export async function getVisit(visitId) {
  const { data } = await api.get(`/visits/${visitId}/`);
  return data;
}

export async function createVisit(values) {
  const { data } = await api.post('/visits/', values);
  return data;
}

export async function updateVisit(visitId, values) {
  const { data } = await api.patch(`/visits/${visitId}/`, values);
  return data;
}

export async function getHospitalDoctors() {
  const { data } = await api.get('/visits/doctors/');
  return data;
}
