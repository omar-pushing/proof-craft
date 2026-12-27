const apiBase = () => import.meta.env.VITE_API_URL || '';

/** Fire-and-forget first-party analytics. The backend allowlist strips anything else. */
export function postEvent(eventName, properties = {}) {
  const api = apiBase();
  if (!api) return Promise.resolve();
  return fetch(`${api}/events`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventName, properties }),
  }).catch(() => {});
}
