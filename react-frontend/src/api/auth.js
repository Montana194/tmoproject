import client from './client';
export const currentUser = () => client.get('/api/user');
export async function login(credentials) {
  await client.get('/sanctum/csrf-cookie');
  return client.post('/api/login', credentials);
}
export const logout = () => client.post('/api/logout');
