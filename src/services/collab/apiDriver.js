const apiBase = () => import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '';

async function apiFetch(path, options = {}) {
  const base = apiBase();
  if (!base) throw new Error('API collaboration driver is not configured. Set VITE_API_URL.');
  const res = await fetch(`${base}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Collaboration request failed.'), { code: data.code });
  return data;
}

const subs = new Set();
let cache = {};
let loaded = false;
const emit = () => subs.forEach((f) => f());

async function refreshList() {
  try {
    const { items } = await apiFetch('/workspaces');
    const next = {};
    for (const w of items || []) {
      const detail = await apiFetch(`/workspaces/${w.id}`);
      next[w.id] = {
        ...detail.workspace,
        desc: detail.workspace.description || '',
        code: cache[w.id]?.code || detail.workspace.code || '',
        created: new Date(detail.workspace.created_at).getTime(),
        members: detail.members.map((m) => ({
          id: m.id,
          name: `${m.first_name} ${m.last_name}`.trim(),
          role: m.role,
        })),
        tasks: detail.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          assignee: t.assignee_user_id,
          due: t.due_date || '',
          status: t.status,
          version: t.version,
        })),
        comments: detail.comments.map((c) => ({
          id: c.id,
          by: c.author_user_id,
          name: `${c.first_name} ${c.last_name}`.trim(),
          at: new Date(c.created_at).getTime(),
          text: c.text,
        })),
        activity: detail.activity.map((a) => ({
          id: a.id,
          at: new Date(a.created_at).getTime(),
          by: a.actor_name,
          text: a.text,
        })),
        shared: (detail.shared || []).map((s) => ({
          id: s.id,
          kind: s.kind,
          title: s.title,
          text: s.text || '',
          data: s.data || undefined,
          by: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
          at: new Date(s.created_at).getTime(),
        })),
      };
    }
    cache = next;
    emit();
  } catch {
    // Keep existing snapshot on transient error
  }
}

export const apiDriver = {
  isLocal: false,
  snapshot: () => {
    if (!loaded && apiBase()) {
      loaded = true;
      refreshList();
    }
    return cache;
  },
  subscribe: (f) => {
    subs.add(f);
    return () => subs.delete(f);
  },
  async create({ name, desc }) {
    const ws = await apiFetch('/workspaces', { method: 'POST', body: JSON.stringify({ name, description: desc }) });
    await refreshList();
    return ws.id;
  },
  async join(codeText) {
    const res = await apiFetch('/workspaces/join', { method: 'POST', body: JSON.stringify({ code: codeText }) });
    await refreshList();
    return res.workspaceId;
  },
  async addTask(id, _user, { title, assignee, due }) {
    await apiFetch(`/workspaces/${id}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ title, assigneeUserId: assignee || null, dueDate: due || null }),
    });
    await refreshList();
  },
  async moveTask(id, _user, taskId, status) {
    await apiFetch(`/workspaces/${id}/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await refreshList();
  },
  async removeTask(id, _user, taskId) {
    await apiFetch(`/workspaces/${id}/tasks/${taskId}`, { method: 'DELETE' });
    await refreshList();
  },
  async comment(id, _user, text) {
    await apiFetch(`/workspaces/${id}/comments`, { method: 'POST', body: JSON.stringify({ text }) });
    await refreshList();
  },
  async share(id, _user, item) {
    await apiFetch(`/workspaces/${id}/shared`, {
      method: 'POST',
      body: JSON.stringify({ kind: item.kind || 'note', title: item.title, text: item.text || '', data: item.data || null }),
    });
    await refreshList();
  },
  async createInvite(id) {
    const res = await apiFetch(`/workspaces/${id}/invites`, { method: 'POST' });
    if (cache[id]) { cache[id] = { ...cache[id], code: res.code }; emit(); }
    return res.code;
  },
  async setRole(id, _user, memberId, role) {
    await apiFetch(`/workspaces/${id}/members/${memberId}`, { method: 'PATCH', body: JSON.stringify({ role }) });
    await refreshList();
  },
  async removeMember(id, _user, memberId) {
    await apiFetch(`/workspaces/${id}/members/${memberId}`, { method: 'DELETE' });
    await refreshList();
  },
  async leave(id) {
    await apiFetch(`/workspaces/${id}/leave`, { method: 'POST' });
    await refreshList();
  },
  async deleteWorkspace(id) {
    await apiFetch(`/workspaces/${id}`, { method: 'DELETE' });
    await refreshList();
  },
};
