import client from './client';

export const listDrivers = (params, signal) => client.get('/api/drivers', { params, signal });
export const getDriver = id => client.get(`/api/drivers/${id}`);
export const registerDriver = data => client.post('/api/drivers/register', data);
export const createDriver = data => client.post('/api/drivers', data);
export const approveDriver = id => client.patch(`/api/drivers/${id}/approve`);
export const updateDriver = (id, data) => client.put(`/api/drivers/${id}`, data);
export const deactivateDriver = id => client.delete(`/api/drivers/${id}`);
export const driverTickets = (id, page = 1) => client.get(`/api/drivers/${id}/tickets`, { params: { page } });
