'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { ils, dateRange, dShort, dTime, orderStatus, CATS, initials, steps, FLAG_HE, needsOnboarding, VAULT_STATUS, ROLE_HE, timeLeft } from '@/lib/util';
import { useApp } from '@/components/App';
import { Loading, Empty, Glyph } from '@/components/Bits';
import { IdUpload } from '@/components/IdUpload';
import { PhoneVerify } from '@/components/PhoneVerify';
import { Details } from '@/components/Details';
import { VaultHome, VaultList, Activity } from '@/components/VaultHome';
import { ItemCard } from '@/components/Market';
import { unregisterPush, APP, biometry, lockEnabled, setLockEnabled, unlock } from '@/lib/native';

const TITLES = { home: 'הכספות שלי', vaults: 'הכספות שלי', items: 'המודעות שלי', activity: 'פעולות ותנועות', notifications: 'התראות', profile: 'פרטים ואימות', support: 'צ׳אט עם התמיכה' };
const RI = {
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 16.5c.7-1.5 2-2.2 3.5-2.2s2.8.7 3.5 2.2M14.5 10h4M14.5 13.5h3"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><path d="M12 17h.01"/>',
  law: '<path d="M7 3h10v18H7z"/><path d="M10 8h4M10 12h4M10 16h2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  key: '<path d="M10 3H5v18h5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
};
const RIco = ({ d }) => <i className="acc-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} /></i>;

export default function Page() { return <Suspense fallback={<Loading />}><Me /></Suspense>; }

function Me() {
  const { user, profile, priv, toast } = useApp();
  const tab = useSearchParams().get('tab') || '';
  const router = useRouter();
  useEffect(() => { if (user === null) router.replace('/login/?next=/me/'); }, [user, router]);

  if (!user || !profile) return <Loading />;
  const logout = async () => { await unregisterPush(); await sb.auth.signOut(); toast('התנתקת'); router.push('/'); };
  const own = tab === 'vaults' || tab === 'home';

  return (
    <div className="wrap acc">
      {needsOnboarding(profile) && tab !== 'profile' && <div className="banner" style={{ marginBottom: 16 }}><span><b>החשבון עוד לא מאומת.</b> צריך לאמת טלפון ותעודת זהות לפני שסוגרים עסקה.</span><Link href="/onboarding/" className="btn vault sm">להשלמת האימות</Link></div>}
      {!tab && <AccountMenu onLogout={logout} />}
      {tab && !own && <Link href="/me/" className="acc-back"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>החשבון</Link>}
      {own && <VaultList />}
      {tab === 'activity' && <Activity />}
      {tab === 'items' && <MyItems />}
      {tab === 'profile' && <Profile />}
      {tab === 'support' && <Support />}
      {tab === 'notifications' && <Notifications />}
    </div>
  );
}

function AccountMenu({ onLogout }) {
  const { profile, priv, unread, isAdmin } = useApp();
  const verified = !needsOnboarding(profile);
  const rows = [
    ['/me/?tab=items', RI.list, 'המודעות שלי'],
    ['/me/?tab=notifications', RI.bell, 'התראות', unread ? `${unread} חדשות` : '', !!unread],
    ['/me/?tab=activity', RI.doc, 'פעולות ותנועות'],
    ['/me/?tab=profile', RI.id, 'פרטים ואימות', verified ? 'מאומת ✓' : 'צריך להשלים', !verified],
    ['/me/?tab=support', RI.chat, 'צ׳אט עם התמיכה'],
    ['/trust/', RI.help, 'הגנה ושאלות נפוצות'],
    ['/terms/', RI.law, 'תקנון ופרטיות'],
    ...(isAdmin ? [['/admin/', RI.gear, 'ניהול האתר']] : []),
  ];
  return <>
    <div className="acc-id card">
      <span className="avatar lg">{profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : initials(profile.display_name)}</span>
      <div><b>{profile.display_name}</b><small dir="ltr">{priv?.email}</small>{verified && <span className="acc-ok">חשבון מאומת ✓</span>}</div>
    </div>
    <nav className="acc-list card" aria-label="החשבון">
      {rows.map(([href, d, t, note, hot]) => (
        <Link key={href} href={href}><RIco d={d} /><b>{t}</b>{note && <span className={hot ? 'acc-hot' : 'acc-note'}>{note}</span>}<svg className="acc-arr" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></Link>
      ))}
    </nav>
    <button className="acc-out" onClick={onLogout}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: RI.key }} />יציאה</button>
    <p className="acc-demo">גרסת הדגמה · התשלום מדומה</p>
  </>;
}

function Profile() {
  const { profile, priv, refreshProfile, toast } = useApp();
  const [f, setF] = useState({ display_name: profile.display_name, city: profile.city || '', bio: profile.bio || '', legal_name: priv?.legal_name || '' });
  const save = async () => {
    if (f.display_name.trim().length < 2) return toast('חסר שם', 'bad');
    const a = await sb.from('profiles').update({ display_name: f.display_name.trim(), city: f.city.trim() || null, bio: f.bio.trim() || null }).eq('id', profile.id);
    const b = await sb.from('profile_private').update({ legal_name: f.legal_name.trim() || null }).eq('id', profile.id);
    if (a.error || b.error) return toast(errText(a.error || b.error), 'bad');
    refreshProfile(); toast('נשמר', 'ok');
  };
  return <>
    <h1>פרופיל ואימות</h1>
    <section className="card stack"><h3>אימות זהות</h3><IdUpload /></section>
    <section className="card stack"><h3>טלפון</h3>
      {profile.phone_verified ? <div className="banner ok"><span><b dir="ltr">{priv?.phone}</b> · מאומת. עדכוני עסקאות יגיעו לכאן.</span></div> : <PhoneVerify />}
    </section>
    <section className="card stack"><h3>פרטים אישיים ותמונת פרופיל</h3><Details /></section>
    {APP && <LockSetting />}
    <section className="card stack"><h3>פרטים</h3>
      <div className="row2"><div className="field"><label htmlFor="dn">שם שמוצג לאחרים</label><input id="dn" value={f.display_name} onChange={e => setF({ ...f, display_name: e.target.value })} /></div><div className="field"><label htmlFor="ln">שם מלא כמו בתעודה (פרטי)</label><input id="ln" value={f.legal_name} onChange={e => setF({ ...f, legal_name: e.target.value })} /></div></div>
      <div className="row2"><div className="field"><label htmlFor="ct">עיר</label><input id="ct" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></div><div className="field"><label htmlFor="em">אימייל</label><input id="em" dir="ltr" value={priv?.email || ''} disabled /></div></div>
      <div className="field"><label htmlFor="bi">כמה מילים עליך (מוצג בפרופיל)</label><textarea id="bi" value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} /></div>
      <button className="btn" style={{ justifySelf: 'start' }} onClick={save}>שמירה</button>
    </section>
  </>;
}

function LockSetting() {
  const { toast } = useApp();
  const [bio, setBio] = useState(null);
  const [on, setOn] = useState(lockEnabled());
  useEffect(() => { biometry().then(setBio); }, []);
  if (!bio?.available) return null;
  const flip = async () => {
    try { await unlock(); setLockEnabled(!on); setOn(!on); toast(on ? 'הנעילה בוטלה' : `האפליקציה תינעל עם ${bio.name}`, 'ok'); } catch {}
  };
  return <section className="card stack"><h3>נעילה עם {bio.name}</h3>
    <p className="muted">כשהאפליקציה נפתחת, או חוזרת אחרי יותר מדקה ברקע, היא תבקש {bio.name}.</p>
    <button className={`btn ${on ? 'ghost' : ''}`} style={{ justifySelf: 'start' }} onClick={flip}>{on ? 'ביטול הנעילה' : `הפעלת ${bio.name}`}</button>
  </section>;
}

function Support() {
  const { user, toast } = useApp();
  const [msgs, setMsgs] = useState(null);
  const [t, setT] = useState('');
  const box = useRef(null);
  const load = useCallback(async () => {
    const { data } = await sb.from('support_messages').select('*').eq('thread_user', user.id).order('created_at');
    setMsgs(data || []);
  }, [user]);
  useEffect(() => {
    load();
    const ch = sb.channel('sup-' + user.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `thread_user=eq.${user.id}` }, load).subscribe();
    const iv = setInterval(load, 15000);
    return () => { sb.removeChannel(ch); clearInterval(iv); };
  }, [load, user]);
  useEffect(() => { box.current && (box.current.scrollTop = box.current.scrollHeight); }, [msgs]);
  const send = async e => {
    e.preventDefault(); if (!t.trim()) return;
    const { error } = await sb.from('support_messages').insert({ thread_user: user.id, sender_id: user.id, body: t.trim() });
    if (error) return toast(errText(error), 'bad');
    setT(''); load();
  };
  return <>
    <h1>צ׳אט תמיכה</h1>
    <section className="card stack">
      <div className="chat" ref={box}>
        <div className="bubble staff">שלום! כאן צוות SafeSafe. כתבו לנו כל שאלה על עסקה, מודעה או אימות חשבון. אם זה על עסקה פתוחה, ציינו את מספר הכספת.<time>צוות SafeSafe</time></div>
        {msgs === null ? <Loading /> : msgs.map(m => <div key={m.id} className={`bubble ${m.from_staff ? 'staff' : 'me'}`}>{m.body}<time>{dTime(m.created_at)}{m.from_staff ? ' · צוות' : ''}</time></div>)}
      </div>
      <form className="composer" onSubmit={send}><input value={t} onChange={e => setT(e.target.value)} placeholder="כתבו הודעה…" aria-label="הודעה" maxLength={2000} /><button className="btn">שליחה</button></form>
    </section>
  </>;
}

function Notifications() {
  const { user, refreshUnread } = useApp();
  const [list, setList] = useState(null);
  useEffect(() => {
    sb.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100)
      .then(async ({ data }) => { setList(data || []); await sb.rpc('mark_notifications_read'); refreshUnread(); });
  }, [user, refreshUnread]);
  return <>
    <h1>התראות</h1>
    <p className="muted" style={{ marginTop: -8 }}>כל מה שקורה בעסקאות ובמודעות שלך. בגרסה החיה ההתראות יישלחו גם בוואטסאפ ובמייל.</p>
    {list === null ? <Loading /> : list.length ? <section className="card"><div className="notif-list">{list.map(n => (
      <Link key={n.id} href={n.link || '/me/'} className={`notif ${n.read ? '' : 'new'}`}>
        <span className="notif-dot" aria-hidden="true" />
        <span className="notif-txt"><b>{n.title}</b>{n.body && <span>{n.body}</span>}</span>
        <time className="num">{dTime(n.created_at)}</time>
      </Link>))}</div></section> : <Empty>אין עדיין התראות. כשמישהו יקנה ממך או כשהמוכר יעביר לך, זה יופיע כאן.</Empty>}
  </>;
}

function MyItems() {
  const { user } = useApp();
  const [rows, setRows] = useState(null);
  useEffect(() => { sb.from('items').select('*').eq('seller_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setRows(data || [])); }, [user]);
  if (rows === null) return <Loading />;
  const fix = rows.filter(r => r.status === 'rejected');
  return <>
    <div className="vh-h" style={{ marginBottom: 14 }}><h1 style={{ fontSize: 'clamp(28px,4vw,40px)', fontWeight: 900 }}>המודעות שלי</h1><Link href="/market/sell/" className="btn vault">+ מכירה חדשה</Link></div>
    {fix.length > 0 && <div className="vh-todo" style={{ marginBottom: 14 }}><h2>צריך תיקון</h2>{fix.map(r => <Link key={r.id} href={`/market/sell/?id=${r.id}`} className="vh-todo-row"><span><b>{r.title}</b> · {r.reject_reason || 'הצוות ביקש תיקון'}</span><span className="link">לתיקון</span></Link>)}</div>}
    {rows.length ? <div className="mk-grid">{rows.map(it => <ItemCard key={it.id} item={it} mine />)}</div>
      : <Empty>עוד לא פרסמת כלום. יש לך חופשה, טלפון או רהיט שאתה רוצה למכור? <Link href="/market/sell/" className="link">למכירה ראשונה</Link></Empty>}
  </>;
}
