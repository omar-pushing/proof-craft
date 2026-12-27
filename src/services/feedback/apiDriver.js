const apiBase = () => import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
  const base = apiBase();
  if (!base) throw new Error('Feedback API is not configured.');
  const res = await fetch(`${base}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Feedback request failed.');
  return data;
}

const subs = new Set();
let cache = [];

const mapRow = (row) => (row ? {
  ...row,
  at: row.created_at ? Date.parse(row.created_at) : row.at || Date.now(),
  userId: row.user_id || row.userId || null,
  canContact: row.can_contact ?? row.canContact ?? false,
  note: row.internal_note ?? row.note ?? '',
} : row);

const STATUS_FROM_UI = { 'in progress': 'in_progress', done: 'resolved', new: 'new', triaged: 'triaged', resolved: 'resolved', closed: 'closed', in_progress: 'in_progress' };

export const apiFeedback = {
  isLocal: false,
  snapshot: () => cache,
  subscribe: (f) => (subs.add(f), () => subs.delete(f)),
  async submit(item) {
    const created = mapRow(await request('/feedback', { method: 'POST', body: JSON.stringify(item) }));
    cache = [created, ...cache];
    subs.forEach((f) => f());
    return created;
  },
  async listMine() {
    const { items } = await request('/me/feedback');
    cache = (items || []).map(mapRow);
    subs.forEach((f) => f());
    return cache;
  },
  async listAll() {
    const { items } = await request('/admin/feedback');
    const mapped = (items || []).map(mapRow);
    cache = mapped;
    subs.forEach((f) => f());
    return mapped;
  },
  async update(id, patch) {
    const updated = await request(`/admin/feedback/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: patch.status ? STATUS_FROM_UI[patch.status] || patch.status : undefined,
        internalNote: patch.internalNote ?? patch.note,
        reason: patch.reason || patch.note || 'Admin triage from portal',
      }),
    });
    const mapped = mapRow(updated);
    cache = cache.map((x) => (x.id === id ? { ...x, ...mapped } : x));
    subs.forEach((f) => f());
    return mapped;
  },
  async remove(id) {
    await request(`/admin/feedback/${id}`, { method: 'DELETE' });
    cache = cache.filter((x) => x.id !== id);
    subs.forEach((f) => f());
  },
};
