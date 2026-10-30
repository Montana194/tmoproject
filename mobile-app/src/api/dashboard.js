import api from './client';

export const getMobileDashboard = () => api.get('/api/mobile/dashboard');
