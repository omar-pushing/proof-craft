import { createStore, useStore } from '@/lib/store.js';
import { APP } from '@/config/app.js';
import { LEGAL } from '@/config/legal.js';

/**
 * Accounts. Authentication is backend-only: a user becomes signed in solely by syncing a
 * backend-verified user (GET /me) via syncBackendUser below. The local store mirrors that
 * user (and per-user app data) in this browser; each tab has its own signed-in user
 * (sessionStorage), so two tabs can act as two people. There is no local/mock login path.
 */
const USERS = 'pc:users';
const readUsers = () => { try { return JSON.parse(localStorage.getItem(USERS)) || []; } catch { return []; } };
const readUid = () => { try { return sessionStorage.getItem('pc:uid'); } catch { return null; } };
const readBackend = () => { try { return sessionStorage.getItem('pc:backend') === '1'; } catch { return false; } };
export const session = createStore({ uid: readUid(), backend: readBackend(), users: readUsers() });
export const useSession = (sel) => useStore(session, sel);
export const useUser = () => useSession((s) => s.users.find((u) => u.id === s.uid) || null);
export const getUser = () => { const s = session.get(); return s.users.find((u) => u.id === s.uid) || null; };
const save = (users) => { try { localStorage.setItem(USERS, JSON.stringify(users)); } catch { /* ignore */ } session.set({ users }); };
const login = (id) => { try { sessionStorage.setItem('pc:uid', id); sessionStorage.setItem('pc:backend', '1'); } catch { /* ignore */ } session.set({ uid: id, backend: true }); };
export const isAdmin = (u) => !!u && (u.admin === true || APP.adminEmails.includes((u.email || '').toLowerCase()));
export const adminRole = (u) => (isAdmin(u) ? (u.adminRole || 'owner') : null);
export const listUsers = () => readUsers();
/** Bridge for backend-authenticated users (GET /me): upsert the server user into the local store and log in as them. */
export function syncBackendUser(backendUser, permissions) {
  if (!backendUser?.id) return null;
  const users = readUsers(); const existing = users.find((u) => u.id === backendUser.id);
  const user = {
    ...(existing || {}),
    id: backendUser.id,
    firstName: backendUser.firstName || existing?.firstName || '',
    lastName: backendUser.lastName || existing?.lastName || '',
    name: backendUser.name || `${backendUser.firstName || ''} ${backendUser.lastName || ''}`.trim() || existing?.name || '',
    email: backendUser.email || existing?.email || '',
    provider: backendUser.provider || existing?.provider || 'email',
    backend: true,
    picture: backendUser.picture || existing?.picture || '',
    sub: backendUser.sub || existing?.sub || '',
    admin: permissions ? !!permissions.isAdmin : backendUser.adminRole ? true : existing?.admin || false,
    adminRole: backendUser.adminRole || (permissions ? null : existing?.adminRole || null),
    status: backendUser.status || existing?.status || 'active',
    profile: { ...(existing?.profile || {}), ...(backendUser.profile || {}) },
    verification: { email: false, ...(existing?.verification || {}), ...(backendUser.verification || {}) },
    consent: existing?.consent || { termsVersion: LEGAL.termsVersion, privacyVersion: LEGAL.privacyVersion, at: backendUser.createdAt ? Date.parse(backendUser.createdAt) || Date.now() : Date.now(), marketing: false, hardship: false },
    created: existing?.created || (backendUser.createdAt ? Date.parse(backendUser.createdAt) || Date.now() : Date.now()),
  };
  save(existing ? users.map((u) => (u.id === user.id ? user : u)) : [...users, user]);
  login(user.id);
  return user;
}
export function updateUser(id, patch) {
  save(readUsers().map((u) => (u.id !== id ? u : { ...u, ...patch, profile: { ...u.profile, ...(patch.profile || {}) }, consent: { ...u.consent, ...(patch.consent || {}) }, verification: { ...u.verification, ...(patch.verification || {}) } })));
}
export function signOut() { try { sessionStorage.removeItem('pc:uid'); sessionStorage.removeItem('pc:backend'); } catch { /* ignore */ } session.set({ uid: null, backend: false }); }
export function deleteAccount(id) {
  save(readUsers().filter((u) => u.id !== id));
  try { localStorage.removeItem(`pc:data:${id}`); } catch { /* ignore */ }
  signOut();
}
