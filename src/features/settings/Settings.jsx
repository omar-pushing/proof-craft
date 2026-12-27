import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHead from '@/components/ui/PageHead.jsx';
import Button from '@/components/ui/Button.jsx';
import Dialog from '@/components/ui/Dialog.jsx';
import { Empty } from '@/components/ui/Bits.jsx';
import { GOALS, HEARD, STATUS, YEARS } from '@/features/auth/options.js';
import { APP } from '@/config/app.js';
import { LEGAL } from '@/config/legal.js';
import { useUserStore } from '@/state/userData.js';
import { deleteAccount, isAdmin, updateUser, useUser } from '@/state/session.js';
import { feedback, useMyFeedback } from '@/services/feedback/index.js';
import { auth } from '@/services/auth/index.js';
import { openFeedback } from '@/state/ui.js';
import { validEmail } from '@/lib/email.js';
import { download } from '@/lib/download.js';
import { toast } from '@/state/toast.js';
import { useT } from '@/i18n/index.js';
import { Link } from 'react-router-dom';

export default function Settings() {
  const { t, lang } = useT(); const store = useUserStore(), user = useUser(), nav = useNavigate(), mine = useMyFeedback(user.id);
  const [ask, setAsk] = useState(false), [err, setErr] = useState({}); const p = user.profile || {}, c = user.consent || {};
  useEffect(() => { if (!feedback.isLocal) feedback.listMine().catch(() => {}); }, []);
  const saveProfile = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), er = {};
    if (f.name.trim().length < 2) er.name = 'Enter your name.'; if (f.email && !validEmail(f.email)) er.email = 'That email does not look right.';
    setErr(er); if (Object.keys(er).length) return;
    const [firstName, ...rest] = f.name.trim().split(/\s+/);
    try {
      await auth.updateProfile({
        firstName, lastName: rest.join(' ') || firstName, locale: lang,
        profile: { university: f.university || null, faculty: f.faculty || null, year: f.year || null, status: f.status || null, heard: f.heard || null },
      });
    } catch { toast('Could not save to your account. Please try again.'); return; }
    updateUser(user.id, { name: f.name.trim(), email: f.email.trim(), profile: { university: f.university, faculty: f.faculty, year: f.year, status: f.status, heard: f.heard } }); toast('Saved');
  };
  const exportAll = async () => {
    try {
      const created = await auth.requestExport();
      const blob = await auth.downloadExport(created.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'proofcraft-export.json'; a.click();
      URL.revokeObjectURL(url);
      toast('Export downloaded');
      return;
    } catch { /* fall back to the full local export below */ }
    download('proofcraft-data.json', JSON.stringify({ account: { ...user, picture: undefined }, data: store.get() }, null, 2), 'application/json');
  };
  return (
    <>
      <PageHead title="Settings" desc="Your profile, your consents and your data. You are in control of all three." />
      <form className="panel form" onSubmit={saveProfile} key={user.updated}><h2>{t('Profile')}</h2>
        <div className="grid-2"><label>{t('Full name')}<input name="name" defaultValue={user.name} maxLength={60} required /><span className="err">{err.name && t(err.name)}</span></label>
          <label><span>{t('Email')} <span className="opt">({t('optional')})</span></span><input name="email" type="email" defaultValue={user.email} readOnly={!!user.backend} /><span className="err">{err.email && t(err.email)}</span></label>
          <label>{t('University')}<input name="university" defaultValue={p.university || ''} maxLength={80} /></label><label>{t('Faculty or major')}<input name="faculty" defaultValue={p.faculty || ''} maxLength={80} /></label>
          <label>{t('Year')}<select name="year" defaultValue={p.year || ''}><option value="">{t('Choose')}</option>{YEARS.map((y) => <option key={y} value={y}>{t(y)}</option>)}</select></label>
          <label>{t('What describes you best?')}<select name="status" defaultValue={p.status || ''}><option value="">{t('Choose')}</option>{STATUS.map((y) => <option key={y} value={y}>{t(y)}</option>)}</select></label>
          <label>{t('How did you hear about us?')}<select name="heard" defaultValue={p.heard || ''}><option value="">{t('Choose')}</option>{HEARD.map((y) => <option key={y} value={y}>{t(y)}</option>)}</select></label></div>
        <Button type="submit">{t('Save')}</Button></form>
      <section className="panel"><h2>{t('Your consents')}</h2>
        <label className="check"><input type="checkbox" checked={!!c.marketing} onChange={async (e) => { const checked = e.target.checked; try { await auth.updateProfile({ marketing: checked }); updateUser(user.id, { consent: { marketing: checked } }); } catch { toast('Could not save that preference. Please try again.'); } }} /> {t('Send me occasional updates about ProofCraft and opportunities.')}</label>
        {APP.collectHardship && p.hardship && <div className="item"><div className="grow"><b>{t('Your answer about money and studies')}</b><small className="muted">{t(p.hardship === 'yes' ? 'Yes' : 'Not really')}</small></div><Button variant="secondary" size="sm" onClick={() => updateUser(user.id, { profile: { hardship: '' }, consent: { hardship: false } })}>{t('Withdraw and remove')}</Button></div>}
        <div className="row"><Button variant="secondary" size="sm" onClick={() => { store.set({ onboarded: false }); toast('The getting-started guide will show on Today'); }}>{t('Show getting-started guide on Today')}</Button></div>
        <p className="help">{t('Accepted')} <Link to="/terms">{t('Terms of Use')}</Link> {t('and')} <Link to="/privacy">{t('Privacy Policy')}</Link> ({c.termsVersion || LEGAL.termsVersion}) · {new Date(c.at || user.created).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB')}</p></section>
      <section className="panel"><div className="row between"><h2>{t('Your feedback')}</h2><Button size="sm" onClick={() => openFeedback('idea')}>{t('Send feedback')}</Button></div>
        {mine.length === 0 ? <Empty>You have not sent feedback yet. Tell us what to improve.</Empty> : <ul className="list">{mine.slice(0, 8).map((x) => <li key={x.id} className="item top"><div className="grow"><b>{t(x.type)}</b><p className="pre">{x.message}</p></div><span className="status neutral">{t(x.status)}</span></li>)}</ul>}</section>
      {(isAdmin(user) || APP.previewAdmin) && <section className="panel"><h2>Admin</h2>{isAdmin(user) ? <Button to="/admin" variant="secondary">{t('Open admin inbox')}</Button> : <><p className="help">{t('Preview builds can switch admin tools on for testing. Production decides admins on the server.')}</p><Button variant="secondary" onClick={() => updateUser(user.id, { admin: true })}>{t('Enable admin tools (preview only)')}</Button></>}</section>}
      <section className="panel"><h2>{t('Export your data')}</h2><p className="help">{t('Downloads your account details and everything you saved as one JSON file.')}</p><Button variant="secondary" onClick={exportAll}>{t('Download my data')}</Button></section>
      <section className="panel"><h2>{t('Delete your account')}</h2><p className="help">{t('Removes your account and everything saved in it, then signs you out. Content you posted in shared workspaces stays visible to those members until they remove it.')}</p><Button variant="secondary" onClick={() => setAsk(true)}>{t('Delete my account')}</Button></section>
      <Dialog open={ask} onClose={() => setAsk(false)} title={t('Delete your account?')}><p>{t('This cannot be undone.')}</p><div className="row"><Button onClick={async () => { try { await auth.requestDeletion(); } catch { toast('We could not send the deletion request. Please try again.'); return; } try { await auth.signOut(); } catch { /* deletion already revoked server sessions */ } deleteAccount(user.id); toast('Account deletion requested. You have been signed out.'); nav('/'); }}>{t('Yes, delete')}</Button><Button variant="secondary" onClick={() => setAsk(false)}>{t('Cancel')}</Button></div></Dialog>
    </>
  );
}
