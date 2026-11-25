import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_SERVER_URL = 'https://tmotrafficguard.online';

const STALE_HOSTS = ['192.168.', '10.', 'localhost', '127.0.0.1', 'trycloudflare.com', 'hostingersite.com', 'loca.lt'];

let currentBaseUrl = null;

function isStaleUrl(url) {
  if (!url) return false;
  return STALE_HOSTS.some((h) => url.toLowerCase().includes(h));
}

export function getBaseUrl() {
  if (currentBaseUrl) return currentBaseUrl;
  return DEFAULT_SERVER_URL;
}

export async function setCustomServerUrl(url) {
  if (!url || !url.trim()) {
    currentBaseUrl = null;
    await AsyncStorage.removeItem('custom_server_url');
  } else {
    let clean = url.trim().replace(/\/+$/, '');
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = `https://${clean}`;
    }
    currentBaseUrl = clean;
    await AsyncStorage.setItem('custom_server_url', clean);
  }
  return getBaseUrl();
}

export async function getActiveServerUrl() {
  if (!currentBaseUrl) {
    try {
      const saved = await AsyncStorage.getItem('custom_server_url');
      if (saved && isStaleUrl(saved)) {
        await AsyncStorage.removeItem('custom_server_url');
      } else if (saved) {
        currentBaseUrl = saved;
      }
    } catch (_) {}
  }
  return getBaseUrl();
}

const api = axios.create({
  baseURL: getBaseUrl(),
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  timeout: 20000,
});

// Attach Bearer token from storage on every request
api.interceptors.request.use(async (config) => {
  config.baseURL = await getActiveServerUrl();
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-retry transient 502 / 503 / 504 or network hiccups on shared cloud hosting
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;
    if (config && (!status || status === 502 || status === 503 || status === 504)) {
      config._retryCount = config._retryCount || 0;
      if (config._retryCount < 2) {
        config._retryCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 750 * config._retryCount));
        return api(config);
      }
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error) {
  if (!error.response) return 'Cannot connect to TrafficGuard. Check your internet connection.';
  if (error.response.status === 401) return 'Session expired or unauthenticated. Please sign in again.';
  if (error.response.status === 422) {
    const errs = error.response.data?.errors;
    if (errs) return Object.values(errs).flat().join('\n');
  }
  if (error.response.status === 429) return 'Too many attempts. Please wait a moment and try again.';
  if (error.response.status === 403) return 'Access denied. This account does not have mobile access.';
  return error.response.data?.message || 'The request could not be completed. Please try again.';
}

export default api;
