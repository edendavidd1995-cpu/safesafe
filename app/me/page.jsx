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

const TABS = [['home', 'בית'], ['vaults', 'הכספות שלי'], ['items', 'המודעות שלי'], ['activity', 'פעולות ותנועות'], ['notifications', 'התראות'], ['profile', 'חשבון ואימות'], ['support', 'צ׳אט תמיכה']];

export default function Page() { return <Suspense fallback={<Loading />}><Me /></Suspense>; }

function Me() {
  const { user, profile, priv, toast, unread } = useApp();
  const tab = useSearchParams().get('tab') || 'home';
  const router = useRouter();
  useEffect(() => { if (user === null) router.replace('/login/?next=/me/'); }, [user, router]);

  if (!user || !profile) return <Loading />;
  const count = { notifications: unread };

  const logout = async () => { await unregisterPush(); await sb.auth.signOut(); toast('התנתקת'); router.push('/'); };

  return (
    <div className="wrap dash">
      <nav className="side" aria-label="אזור אישי">
        <div className="me-id"><span className="avatar lg">{profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : initials(profile.display_name)}</span><div><b>{profile.display_name}</b><small dir="ltr">{priv?.email}</small></div></div>
        {TABS.map(([k, t]) => <Link key={k} href={`/me/?tab=${k}`} aria-current={tab === k ? 'page' : undefined}><span>{t}</span>{count[k] ? <span className="pill hot">{count[k]}</span> : null}</Link>)}
        <button onClick={logout}>התנתקות</button>
      </nav>
      <div className="dash-main">
        {needsOnboarding(profile) && <div className="banner" style={{ marginBottom: 16 }}><span><b>החשבון עוד לא מאומת.</b> צריך לאמת טלפון ותעודת זהות לפני שסוגרים עסקה.</span><Link href="/onboarding/" className="btn vault sm">להשלמת האימות</Link></div>}
        {tab === 'home' && <VaultHome />}
        {tab === 'vaults' && <VaultList />}
        {tab === 'activity' && <Activity />}
        {tab === 'items' && <MyItems />}
        {tab === 'profile' && <Profile />}
        {tab === 'support' && <Support />}
        {tab === 'notifications' && <Notifications />}
      </div>
    </div>
  );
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
        <div className="bubble staff">שלום! כאן צוות SafeSafe. כתבו לנו כל שאלה על קנייה, מכירה או עסקה פתוחה. אם זה דחוף ויש לכם צ׳ק-אין היום, ציינו את מספר העסקה.<time>צוות SafeSafe</time></div>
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
