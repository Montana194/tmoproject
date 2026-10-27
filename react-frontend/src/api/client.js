import axios from 'axios';

const client = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:8000',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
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
