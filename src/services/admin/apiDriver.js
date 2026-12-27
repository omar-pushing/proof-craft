const apiBase = () => import.meta.env.VITE_API_URL || '';

export const apiAdminEnabled = !!apiBase();

async function request(path, options = {}) {
  const base = apiBase();
  if (!base) throw new Error('Admin API is not configured.');
  const res = await fetch(`${base}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Admin request failed.'), { code: data.code, status: res.status });
  return data;
}

export const apiAdmin = {
  enabled: apiAdminEnabled,
  async overview() { return request('/admin/overview'); },
  async lookupUser(q, reason) {
    const { items } = await request(`/admin/users/lookup?${new URLSearchParams({ q, reason })}`);
    return items || [];
  },
  suspend: (id, reason) => request(`/admin/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }),
  reactivate: (id, reason) => request(`/admin/users/${id}/reactivate`, { method: 'POST', body: JSON.stringify({ reason }) }),
  revokeSessions: (id, reason) => request(`/admin/users/${id}/revoke-sessions`, { method: 'POST', body: JSON.stringify({ reason }) }),
  async flags() { const { items } = await request('/admin/flags'); return items || []; },
  setFlag: (id, enabled, reason) => request(`/admin/flags/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled, reason }) }),
  async privacyRequests() { const { items } = await request('/admin/privacy-requests'); return items || []; },
  updatePrivacy: (id, status, reason) => request(`/admin/privacy-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reason }) }),
  async audit() {
    const { items } = await request('/admin/audit');
    return (items || []).map((r) => ({
      id: r.event_id,
      at: r.occurred_at ? Date.parse(r.occurred_at) : Date.now(),
      actor: r.actor_role || r.actor_admin_id,
      action: r.action,
      target: r.target_id,
      reason: r.reason,
      result: r.result,
    }));
  },
};
