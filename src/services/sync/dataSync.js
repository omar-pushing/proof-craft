import { session } from '@/state/session.js';
import { userStore, emptyData } from '@/state/userData.js';
import { auth } from '@/services/auth/index.js';

const ARRAY_KEYS = ['tasks', 'plans', 'cards', 'decks', 'courses', 'evidence', 'sources', 'tracker', 'stories', 'cvs', 'timeLog', 'reviewLog'];
const subscribed = new Set();
const timers = new Map();
let lastSent = '';

const metaKey = (uid) => `pc:syncmeta:${uid}`;
const readMeta = (uid) => { try { return JSON.parse(localStorage.getItem(metaKey(uid))) || {}; } catch { return {}; } };
const writeMeta = (uid, meta) => { try { localStorage.setItem(metaKey(uid), JSON.stringify(meta)); } catch { /* ignore */ } };

const itemTime = (item) => {
  const raw = item?.updatedAt || item?.updated || 0;
  const parsed = typeof raw === 'number' ? raw : Date.parse(raw || 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

function mergeArrays(localItems, serverItems) {
  const serverById = new Map((serverItems || []).map((item) => [item.id, item]));
  const out = (localItems || []).map((item) => {
    const serverItem = serverById.get(item.id);
    if (!serverItem) return item;
    return itemTime(serverItem) > itemTime(item) ? serverItem : item;
  });
  const localIds = new Set((localItems || []).map((item) => item.id));
  for (const item of serverItems || []) if (!localIds.has(item.id)) out.push(item);
  return out;
}

export function mergeUserData(local, server, localAt = 0, serverAt = 0) {
  if (!server) return local;
  const merged = { ...local };
  for (const key of Object.keys(server)) if (!(key in merged)) merged[key] = server[key];
  for (const key of ARRAY_KEYS) {
    if (Array.isArray(local[key]) || Array.isArray(server[key])) merged[key] = mergeArrays(local[key] || [], server[key] || []);
  }
  const localNewer = (localAt || 0) >= (serverAt || 0);
  if (!localNewer) {
    for (const key of Object.keys(server)) {
      if (!ARRAY_KEYS.includes(key)) merged[key] = server[key];
    }
  }
  return merged;
}

function scrub(data) {
  return { ...data, activeTimer: null };
}

async function pushCurrent(uid) {
  const state = session.get();
  if (state.uid !== uid || !state.backend) return;
  const store = userStore(uid);
  const data = scrub(store.get());
  const signature = JSON.stringify(data);
  if (signature === lastSent) return;
  const clientUpdatedAt = new Date().toISOString();
  try {
    await auth.updateUserData({ data, clientUpdatedAt });
    lastSent = signature;
    writeMeta(uid, { clientUpdatedAt: Date.parse(clientUpdatedAt) });
  } catch (error) {
    if (error?.status === 409) {
      lastSent = '';
      pullAndMergeUserData().catch(() => {});
    }
  }
}

export function ensureUserDataSync(uid) {
  if (!uid || subscribed.has(uid)) return;
  subscribed.add(uid);
  const store = userStore(uid);
  store.subscribe(() => {
    clearTimeout(timers.get(uid));
    timers.set(uid, setTimeout(() => pushCurrent(uid).catch(() => {}), 3000));
  });
}

export async function pullAndMergeUserData() {
  const state = session.get();
  const uid = state.uid;
  if (!uid || !state.backend) return;
  ensureUserDataSync(uid);
  let server;
  try {
    server = await auth.getUserData();
  } catch {
    return;
  }
  if (!server?.data) return;
  const store = userStore(uid);
  const meta = readMeta(uid);
  const serverAt = server.clientUpdatedAt ? Date.parse(server.clientUpdatedAt) : 0;
  const merged = mergeUserData(store.get(), server.data, meta.clientUpdatedAt || 0, serverAt);
  store.replace({ ...emptyData(), ...merged });
  writeMeta(uid, { clientUpdatedAt: Math.max(meta.clientUpdatedAt || 0, serverAt) });
  await pushCurrent(uid).catch(() => {});
}
