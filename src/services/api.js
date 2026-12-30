import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

let accessToken = null;
let refreshRequest = null;

export function setAccessToken(access) {
  accessToken = access;
}

export function clearTokens() {
  accessToken = null;
}

async function renewAccessToken() {
  const baseURL = api.defaults.baseURL.replace(/\/$/, '');
  const { data } = await axios.post(
    `${baseURL}/auth/token/refresh/`,
    {},
    { withCredentials: true, headers: { 'Content-Type': 'application/json' } },
  );
  setAccessToken(data.access);
  return data.access;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (typeof window !== 'undefined') {
    const hospitalId = window.sessionStorage.getItem('medirecord-hospital-id');
    if (hospitalId) {
      config.headers['X-Hospital-ID'] = hospitalId;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const url = request?.url || '';
    const authEndpoint = /\/auth\/(login|register|logout|token\/refresh|password-reset)/.test(url);

    if (error.response?.status !== 401 || !request || request._retry || authEndpoint) {
      return Promise.reject(error);
    }

    request._retry = true;
    if (!refreshRequest) {
      refreshRequest = renewAccessToken().catch((refreshError) => {
        if (refreshError.response?.status === 400 || refreshError.response?.status === 401) {
          clearTokens();
        }
        return Promise.reject(refreshError);
      }).finally(() => {
        refreshRequest = null;
      });
    }

    try {
      const renewedAccessToken = await refreshRequest;
      request.headers.Authorization = `Bearer ${renewedAccessToken}`;
      return api.request(request);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

export default api;
