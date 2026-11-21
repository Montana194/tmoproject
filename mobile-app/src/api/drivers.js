import api from './client';

export const searchDrivers = (search) =>
  api.get('/api/mobile/drivers', { params: { search } });

export const getDriver = (id) =>
  api.get(`/api/mobile/drivers/${id}`);

export const getDriverTickets = (id, page = 1) =>
  api.get(`/api/mobile/drivers/${id}/tickets`, { params: { page } });

export const scanLicense = (data) =>
  api.post('/api/mobile/scan-license', data);

export const quickCreateRoadsideDriver = (data) =>
  api.post('/api/mobile/quick-roadside-driver', data);
