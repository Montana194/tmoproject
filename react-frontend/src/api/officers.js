import client from './client';

export const listOfficers = (params, signal) => client.get('/api/officers', { params, signal });
export const createOfficer = data => client.post('/api/officers', data);
export const updateOfficer = (id, data) => client.put(`/api/officers/${id}`, data);
export const deleteOfficer = id => client.delete(`/api/officers/${id}`);
