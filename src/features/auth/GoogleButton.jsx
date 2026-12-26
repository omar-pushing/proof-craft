import { useEffect, useRef, useState } from 'react';
import { APP } from '@/config/app.js';
import { decodeCredential, googleEnabled, loadGoogle } from '@/services/auth/google.js';
import { useT } from '@/i18n/index.js';
import { toast } from '@/state/toast.js';

const Logo = () => (<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" /><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" /></svg>);

/** Real Google button when a client ID is configured. Otherwise a clearly disabled button that says why. */
export default function GoogleButton({ onCredential }) {
  const { t, lang } = useT(); const ref = useRef(null), cb = useRef(onCredential); cb.current = onCredential; const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!googleEnabled()) return; let alive = true; let resizeTimer; let cleanupResize = () => {};
    const render = (g) => {
      if (!alive || !ref.current) return;
      ref.current.innerHTML = '';
      const width = Math.max(200, Math.min(400, Math.floor(ref.current.clientWidth || 320)));
      g.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width, locale: lang });
    };
    loadGoogle().then((g) => {
      if (!alive || !ref.current) return;
      g.accounts.id.initialize({ client_id: APP.googleClientId, callback: (r) => { const info = decodeCredential(r.credential); info ? cb.current(r.credential) : toast('Google sign-in could not be verified.'); } });
      render(g);
      const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => render(g), 150); };
      window.addEventListener('resize', onResize);
      cleanupResize = () => window.removeEventListener('resize', onResize);
    }).catch(() => alive && setBlocked(true));
    return () => { alive = false; clearTimeout(resizeTimer); cleanupResize(); };
  }, [lang]);
  if (!googleEnabled()) return (<div className="stack"><button type="button" className="btn btn-secondary gbtn" disabled><Logo /> {t('Continue with Google')}</button><p className="help">{t('Google sign-in switches on when a Google client ID is configured. See the README.')}</p></div>);
  return (<div className="stack"><div ref={ref} className="gwrap" style={{ colorScheme: 'light' }} />{blocked && <p className="err" role="alert">{t('Google sign-in is blocked in this browser or network. Use email instead.')}</p>}</div>);
}
