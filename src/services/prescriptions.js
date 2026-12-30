import api from './api';

export async function getPrescriptions(params = {}) {
  const { data } = await api.get('/prescriptions/', { params });
  return data;
}

export async function getMedicineSuggestions(search) {
  const { data } = await api.get('/prescriptions/medicines/', { params: { search } });
  return data;
}

export async function getPrescription(prescriptionId) {
  const { data } = await api.get(`/prescriptions/${prescriptionId}/`);
  return data;
}

export async function createPrescription(values) {
  const { data } = await api.post('/prescriptions/', values);
  return data;
}

export async function updatePrescription(prescriptionId, values) {
  const { data } = await api.patch(`/prescriptions/${prescriptionId}/`, values);
  return data;
}
