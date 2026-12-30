import api, { clearTokens, setAccessToken } from './api';

export async function registerAccount(values) {
  const { data } = await api.post('/auth/register/', values);
  return data;
}

export async function loginAccount(identifier, password) {
  const { data } = await api.post('/auth/login/', { identifier, password });
  setAccessToken(data.access);
  return data.user;
}

export async function restoreAccount() {
  const { data: tokens } = await api.post('/auth/token/refresh/', {}, {
    withCredentials: true,
  });
  setAccessToken(tokens.access);
  const { data } = await api.get('/auth/me/');
  return data;
}

export async function logoutAccount() {
  try {
    await api.post('/auth/logout/');
  } finally {
    clearTokens();
  }
}

export async function requestPasswordReset(email) {
  const { data } = await api.post('/auth/password-reset/', { email });
  return data;
}

export async function confirmPasswordReset(values) {
  const { data } = await api.post('/auth/password-reset/confirm/', values);
  return data;
}

export function getApiError(error) {
  const responseData = error.response?.data;
  if (typeof responseData?.detail === 'string') {
    return responseData.detail;
  }
  if (responseData && typeof responseData === 'object') {
    const messages = Object.values(responseData).flatMap((value) => (
      Array.isArray(value) ? value : [value]
    ));
    const message = messages.find((value) => typeof value === 'string');
    if (message) {
      return message;
    }
  }
  return 'The request could not be completed. Please try again.';
}
