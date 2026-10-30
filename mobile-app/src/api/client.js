import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export function getBaseUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:8000`;
    }
    return 'http://localhost:8000';
  }
  return 'http://192.168.1.10:8000';
}

const api = axios.create({
  baseURL: getBaseUrl(),
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach Bearer token from storage on every request
api.interceptors.request.use(async (config) => {
  config.baseURL = getBaseUrl();
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Retry with localhost if web request to LAN IP fails
api.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;
    if (!error.response && originalRequest && !originalRequest._retry && Platform.OS === 'web') {
      originalRequest._retry = true;
      originalRequest.baseURL = 'http://localhost:8000';
      return api(originalRequest);
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error) {
  if (!error.response) return 'Cannot connect to TrafficGuard. Check that the server is reachable.';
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
