import axios from 'axios';

export function getBaseURL() {
  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL;
  }
  if (typeof window !== 'undefined' && window.location) {
    const protocol = window.location.protocol || 'http:';
    const hostname = window.location.hostname || 'localhost';
    if (hostname === 'localhost' || /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
      return `${protocol}//${hostname}:8000`;
    }
    return '';
  }
  return 'http://localhost:8000';
}

const client = axios.create({
  baseURL: getBaseURL(),
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
});

client.interceptors.request.use(config => {
  if (!config.baseURL || config.baseURL === 'http://localhost:8000') {
    config.baseURL = getBaseURL();
  }
  return config;
});

client.interceptors.response.use(response => response, error => {
  if ([401, 419].includes(error.response?.status)) window.dispatchEvent(new Event('session-expired'));
  return Promise.reject(error);
});

export function errorMessage(error) {
  if (!error.response) return 'Cannot connect to TrafficGuard. Check that the API server is running.';
  if (error.response.status === 419) return 'Your session expired. Please sign in again.';
  if (error.response.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return error.response.data?.message || 'The request could not be completed. Please try again.';
}

export default client;
