import client from './client';
export const listDrivers = (params, signal) => client.get('/api/drivers', { params, signal });
export const getDriver = id => client.get(`/api/drivers/${id}`);
export const createDriver = data => client.post('/api/drivers', data);
export const updateDriver = (id, data) => client.put(`/api/drivers/${id}`, data);
export const deactivateDriver = id => client.delete(`/api/drivers/${id}`);
export const driverTickets = (id, page = 1) => client.get(`/api/drivers/${id}/tickets`, { params: { page } });
