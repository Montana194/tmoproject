import api from './client';

export const searchDrivers = (search) =>
  api.get('/api/mobile/drivers', { params: { search } });

export const getDriver = (id) =>
  api.get(`/api/mobile/drivers/${id}`);

export const getDriverTickets = (id, page = 1) =>
  api.get(`/api/mobile/drivers/${id}/tickets`, { params: { page } });

export const registerDriver = (data) =>
  api.post('/api/mobile/drivers', data);
