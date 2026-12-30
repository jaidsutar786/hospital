import api from './api';

export async function getPatients(params = {}) {
  const { data } = await api.get('/patients/', { params });
  return data;
}

export async function getPatient(patientId) {
  const { data } = await api.get(`/patients/${patientId}/`);
  return data;
}

export async function createPatient(values) {
  const { data } = await api.post('/patients/', values);
  return data;
}

export async function updatePatient(patientId, values) {
  const { data } = await api.patch(`/patients/${patientId}/`, values);
  return data;
}

export async function getPatientHistory(patientId, params = {}) {
  const { data } = await api.get(`/patients/${patientId}/history/`, { params });
  return data;
}
