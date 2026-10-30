import api from './client';

const DEVICE_NAME = 'TrafficGuard Mobile App';

export const mobileLogin = (credentials) =>
  api.post('/api/mobile/login', { ...credentials, device_name: DEVICE_NAME });

export const mobileLogout = () => api.post('/api/mobile/logout');

export const getMe = () => api.get('/api/mobile/user');
