import api from './api';

export async function getHospitalLogoProfile() {
  const { data } = await api.get('/hospitals/current/logo/');
  return data;
}

export async function uploadHospitalLogo(file) {
  const formData = new FormData();
  formData.append('logo', file);
  const { data } = await api.patch('/hospitals/current/logo/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
