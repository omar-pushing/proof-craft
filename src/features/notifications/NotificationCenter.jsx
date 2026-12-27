import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ProofIcon from '@/components/system/ProofIcon.jsx';
import { buildNudges } from '@/services/notifications/nudges.js';
import { todayISO } from '@/lib/dates.js';
import { useData, useUserStore } from '@/state/userData.js';
import { useT } from '@/i18n/index.js';

export default function NotificationCenter() {
  const { t } = useT(); const store = useUserStore(); const location = useLocation(); const panel = useRef(null); const tasks = useData((s) => s.tasks), plans = useData((s) => s.plans), cards = useData((s) => s.cards), tracker = useData((s) => s.tracker); const prefs = useData((s) => s.notificationPrefs || { leadDays: 2, browser: false }); const seen = useData((s) => s.nudgeSeen || {}); const [permission, setPermission] = useState(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const today = todayISO(); const nudges = useMemo(() => buildNudges({ tasks, plans, cards, tracker }, today, prefs.leadDays), [tasks, plans, cards, tracker, today, prefs.leadDays]);
  const [serverNudges, setServerNudges] = useState([]);
  useEffect(() => {
    const api = import.meta.env.VITE_API_URL || '';
    if (!api) return;
    fetch(`${api}/notifications/nudges`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => setServerNudges((data.items || []).map((row) => ({
        id: row.nudge_key, server: true, key: row.nudge_key,
        tone: row.state === 'exam_soon' ? 'soon' : 'today',
        title: row.title, body: row.title, meta: row.due_at ? String(row.due_at).slice(0, 10) : '', to: row.route || '/app/today', seenAt: row.seen_at,
      }))))
      .catch(() => {});
  }, []);
  const mergedNudges = [...nudges, ...serverNudges.filter((s) => !nudges.some((n) => n.id === s.id))];
  const unread = mergedNudges.filter((item) => !seen[item.id] && !item.seenAt).length;
  useEffect(() => {
    if (!prefs.browser || permission !== 'granted' || !nudges.length) return;
    const key = `pc:notified:${today}`; let sent = []; try { sent = JSON.parse(localStorage.getItem(key)) || []; } catch { /* ignore */ }
    const next = nudges.find((item) => !sent.includes(item.id) && (item.tone === 'urgent' || item.tone === 'today')); if (!next) return;
    const note = new Notification(`ProofCraft · ${next.title}`, { body: `${next.body}: ${next.meta}`, tag: next.id, renotify: false }); note.onclick = () => { window.focus(); window.location.assign(next.to); };
    try { localStorage.setItem(key, JSON.stringify([...sent, next.id])); } catch { /* ignore */ }
  }, [nudges, prefs.browser, permission, today]);
  useEffect(() => { panel.current?.removeAttribute('open'); }, [location.pathname]);
  const enable = async () => {
    if (typeof Notification === 'undefined') return;
    const value = await Notification.requestPermission();
    setPermission(value);
    if (value !== 'granted') return;
    store.set({ notificationPrefs: { ...prefs, browser: true } });
    try {
      const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
      const api = import.meta.env.VITE_API_URL || '';
      if (!vapidKey || !api || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
      const reg = await navigator.serviceWorker.register('/sw.js');
      const existing = await reg.pushManager.getSubscription();
      const sub = existing || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(vapidKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) });
      const json = sub.toJSON();
      await fetch(`${api}/notifications/push-subscriptions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint, keys: json.keys, browserLabel: navigator.userAgent.slice(0, 80) }),
      });
    } catch { /* in-page reminders still work without a push subscription */ }
  };
  const markAll = () => {
    store.set({ nudgeSeen: { ...seen, ...Object.fromEntries(mergedNudges.map((item) => [item.id, true])) } });
    const api = import.meta.env.VITE_API_URL || '';
    if (api) for (const item of mergedNudges.filter((x) => x.server && !x.seenAt)) fetch(`${api}/notifications/nudges/${encodeURIComponent(item.key)}/seen`, { method: 'POST', credentials: 'include' }).catch(() => {});
  };
  return <details ref={panel} className="notification-center"><summary aria-label={t('Notifications')}><ProofIcon name="notification" size="sm" tone={unread ? 'yellow' : 'ink'} />{unread > 0 && <span>{unread}</span>}</summary><div className="notification-pop"><header><div><span className="ds-kicker">{t('Your next moves')}</span><h2>{t('Notifications')}</h2></div>{unread > 0 && <button onClick={markAll}>{t('Mark all read')}</button>}</header>
    {mergedNudges.length ? <ul>{mergedNudges.map((item) => <li key={item.id} className={`nudge-${item.tone}${seen[item.id] || item.seenAt ? ' read' : ''}`}><Link to={item.to} onClick={() => { store.set({ nudgeSeen: { ...seen, [item.id]: true } }); const api = import.meta.env.VITE_API_URL || ''; if (api && item.server) fetch(`${api}/notifications/nudges/${encodeURIComponent(item.key)}/seen`, { method: 'POST', credentials: 'include' }).catch(() => {}); }}><span /><div><small>{t(item.title)}</small><b>{item.body}</b><em>{t(item.meta)}</em></div></Link></li>)}</ul> : <div className="notification-empty"><ProofIcon name="notification" tone="green" /><b>{t('Nothing needs attention right now')}</b><p>{t('ProofCraft will surface approaching tasks, exams, reviews and follow-ups here.')}</p></div>}
    <footer>{permission !== 'granted' ? <button onClick={enable} disabled={permission === 'denied' || permission === 'unsupported'}>{t(permission === 'denied' ? 'Device notifications are blocked in your browser' : permission === 'unsupported' ? 'Device notifications are not supported here' : 'Enable free device reminders')}</button> : <span>{t('Device reminders are on')}</span>}<Link to="/app/integrations">{t('Reminder settings')}</Link></footer>
  </div></details>;
}
