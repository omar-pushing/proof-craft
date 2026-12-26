import { createStore, useStore } from '@/lib/store.js';
import { uid } from '@/lib/id.js';
import { APP } from '@/config/app.js';
import { LEGAL } from '@/config/legal.js';

/**
 * Accounts. In this build profiles live in this browser (localStorage) and each tab has its own signed-in user (sessionStorage),
 * so two tabs can act as two people. The preview auth driver records verification state; production must verify identifiers server-side.
 * The rest of the app only uses { uid, useUser() }, so replacing this module with a real backend does not touch features.
 */
const USERS = 'pc:users';
const readUsers = () => { try { return JSON.parse(localStorage.getItem(USERS)) || []; } catch { return []; } };
const readUid = () => { try { return sessionStorage.getItem('pc:uid'); } catch { return null; } };
export const session = createStore({ uid: readUid(), users: readUsers() });
export const useSession = (sel) => useStore(session, sel);
export const useUser = () => useSession((s) => s.users.find((u) => u.id === s.uid) || null);
export const getUser = () => { const s = session.get(); return s.users.find((u) => u.id === s.uid) || null; };
const save = (users) => { try { localStorage.setItem(USERS, JSON.stringify(users)); } catch { /* ignore */ } session.set({ users }); };
const login = (id) => { try { sessionStorage.setItem('pc:uid', id); } catch { /* ignore */ } session.set({ uid: id }); };
export const isAdmin = (u) => !!u && (u.admin === true || APP.adminEmails.includes((u.email || '').toLowerCase()));
export const adminRole = (u) => (isAdmin(u) ? (u.adminRole || 'owner') : null);
export const listUsers = () => readUsers();
export const loginUser = (id) => { const user = readUsers().find((u) => u.id === id); if (user) login(id); return user || null; };

/** @returns {{user?:object,error?:'email-exists'}} */
export function signUp({ firstName = '', lastName = '', name = '', email = '', provider = 'email', sub = '', picture = '', profile = {}, consent = {}, verification = {} }) {
  const users = readUsers();
  if (email && users.some((u) => u.email && u.email.toLowerCase() === email.toLowerCase())) return { error: 'email-exists' };
  const fullName = `${firstName} ${lastName}`.trim() || name.trim();
  const user = { id: uid(), firstName: firstName.trim().slice(0, 40), lastName: lastName.trim().slice(0, 40), name: fullName.slice(0, 80), email: email.trim(), provider, sub, picture, created: Date.now(), admin: false, adminRole: null, status: 'active', profile,
    verification: { email: false, ...verification },
    consent: { termsVersion: LEGAL.termsVersion, privacyVersion: LEGAL.privacyVersion, at: Date.now(), marketing: false, hardship: false, ...consent } };
  save([...users, user]); login(user.id); return { user };
}
export function signInEmail(email) { const value = String(email || '').toLowerCase(); const u = readUsers().find((x) => x.email && x.email.toLowerCase() === value); if (u) login(u.id); return u || null; }
export function signInGoogle({ sub, email }) { const u = readUsers().find((x) => (x.sub && x.sub === sub) || (email && x.email && x.email.toLowerCase() === email.toLowerCase())); if (u) login(u.id); return u || null; }
export function signInExisting(id) { if (readUsers().some((u) => u.id === id)) login(id); }
/** Bridge for backend-authenticated users (GET /me): upsert the server user into the local store and log in as them. */
export function syncBackendUser(backendUser) {
  if (!backendUser?.id) return null;
  const users = readUsers(); const existing = users.find((u) => u.id === backendUser.id);
  const user = {
    ...(existing || {}),
    id: backendUser.id,
    firstName: backendUser.firstName || existing?.firstName || '',
    lastName: backendUser.lastName || existing?.lastName || '',
    name: backendUser.name || `${backendUser.firstName || ''} ${backendUser.lastName || ''}`.trim() || existing?.name || '',
    email: backendUser.email || existing?.email || '',
    provider: existing?.provider || 'email',
    picture: backendUser.picture || existing?.picture || '',
    sub: backendUser.sub || existing?.sub || '',
    admin: backendUser.adminRole ? true : existing?.admin || false,
    adminRole: backendUser.adminRole || existing?.adminRole || null,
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
export function signOut() { try { sessionStorage.removeItem('pc:uid'); } catch { /* ignore */ } session.set({ uid: null }); }
export function deleteAccount(id) {
  save(readUsers().filter((u) => u.id !== id));
  try { localStorage.removeItem(`pc:data:${id}`); } catch { /* ignore */ }
  signOut();
}
