import api from './client';

export const getMyTickets = (page = 1, search = '') =>
  api.get('/api/mobile/tickets', { params: { page, search } });

export const issueTicket = (data) => {
  // Generate a UUID v4 request_id for idempotency
  const requestId = generateUUID();
  return api.post('/api/mobile/tickets', { ...data, request_id: requestId });
};

// Simple UUID v4 generator using Math.random as a fallback
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
