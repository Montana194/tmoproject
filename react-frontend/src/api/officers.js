import client from './client';

export const listOfficers = (params, signal) => client.get('/api/officers', { params, signal });
export const createOfficer = data => client.post('/api/officers', data);
