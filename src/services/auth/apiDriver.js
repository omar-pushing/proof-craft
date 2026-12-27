/**
 * Production boundary. The backend should implement these calls with secure, same-site sessions.
 * This file deliberately fails loudly until VITE_API_URL is configured and endpoints exist.
 */
const base = () => import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
async function request(path, options = {}) {
  if (!base()) throw new Error('The production authentication API is not configured.');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (options.method && options.method !== 'GET' && !headers['Idempotency-Key'] && typeof crypto !== 'undefined' && crypto.randomUUID) {
    headers['Idempotency-Key'] = crypto.randomUUID();
  }
  const response = await fetch(`${base()}${path}`, { credentials: 'include', ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message || 'Authentication request failed.'), { code: data.code || 'server_failure', status: response.status });
  return data;
}
export const apiAuthDriver = {
  requestChallenge: (body) => request('/auth/challenges', { method: 'POST', body: JSON.stringify(body) }),
  verifyChallenge: ({ challengeId, code }) => request(`/auth/challenges/${challengeId}/verify`, { method: 'POST', body: JSON.stringify({ code }) }),
  continueWithGoogle: ({ credential }) => request('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  completeRegistration: (body) => request('/auth/registrations/complete', { method: 'POST', body: JSON.stringify(body) }),
  getSession: () => request('/me'),
  signOut: () => request('/auth/logout', { method: 'POST' }),
  revokeSession: (body = {}) => request('/auth/sessions/revoke', { method: 'POST', body: JSON.stringify(body) }),
  verifySecondaryIdentifier: (body) => request('/auth/identifiers/verify', { method: 'POST', body: JSON.stringify(body) }),
  requestDeletion: () => request('/privacy/deletions', { method: 'POST' }),
  updateProfile: (body) => request('/me', { method: 'PATCH', body: JSON.stringify(body) }),
  getUserData: () => request('/me/data'),
  updateUserData: (body) => request('/me/data', { method: 'PUT', body: JSON.stringify(body) }),
  requestExport: () => request('/privacy/exports', { method: 'POST' }),
  async downloadExport(id) {
    const res = await fetch(`${base()}/privacy/exports/${id}/download`, { credentials: 'include' });
    if (!res.ok) throw Object.assign(new Error('Export download failed.'), { code: 'server_failure', status: res.status });
    return res.blob();
  },
};
