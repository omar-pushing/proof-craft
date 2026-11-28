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

export const apiFeedback = {
  isLocal: false,
  snapshot: () => cache,
  subscribe: (f) => (subs.add(f), () => subs.delete(f)),
  async submit(item) {
    const created = await request('/feedback', { method: 'POST', body: JSON.stringify(item) });
    cache = [created, ...cache];
    subs.forEach((f) => f());
    return created;
  },
  async listMine() {
    const { items } = await request('/me/feedback');
    cache = items || [];
    subs.forEach((f) => f());
    return cache;
  },
  async listAll() {
    const { items } = await request('/admin/feedback');
    return items || [];
  },
  async update(id, patch) {
    return request(`/admin/feedback/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },
};
