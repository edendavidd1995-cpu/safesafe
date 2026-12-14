'use client';
import { createContext, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { ils, num, initials } from '@/lib/util';
import { ChatWidget } from '@/components/ChatWidget';
import { Mark } from './Bits';
import { APP, initNative, registerPush, tap, lockEnabled, unlock, onResumeAfter } from '@/lib/native';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = loading
  const [profile, setProfile] = useState(null);
  const [priv, setPriv] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [unread, setUnread] = useState(0);
  const router = useRouter();
  useEffect(() => { initNative(p => router.push(p)); }, [router]);
  useEffect(() => { if (session?.user?.id) registerPush(session.user.id, p => router.push(p)); }, [session, router]);

  const loadProfile = useCallback(async (uid) => {
    if (!uid) { setProfile(null); setPriv(null); return; }
    const [{ data: p }, { data: q }] = await Promise.all([
      sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
      sb.from('profile_private').select('*').eq('id', uid).maybeSingle(),
    ]);
    setProfile(p); setPriv(q);
  }, []);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); loadProfile(data.session?.user?.id); });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => { setSession(s); loadProfile(s?.user?.id); });
    sb.rpc('trust_stats').then(({ data }) => data && setStats(data));
    sb.from('app_settings').select('fee_pct,fee_payer').eq('id', 1).maybeSingle().then(({ data }) => data && setSettings(data));
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const toast = useCallback((msg, tone = 'ink') => {
    const id = Math.random();
    setToasts(t => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }, []);

  const refreshProfile = useCallback(() => loadProfile(session?.user?.id), [session, loadProfile]);
  const refreshUnread = useCallback(async () => {
    const uid = session?.user?.id; if (!uid) { setUnread(0); return; }
    const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('read', false);
    setUnread(count || 0);
  }, [session]);
  useEffect(() => {
    const uid = session?.user?.id; if (!uid) { setUnread(0); return; }
    refreshUnread();
    const ch = sb.channel('notif-' + uid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => { refreshUnread(); }).subscribe();
    const iv = setInterval(refreshUnread, 60000);
    return () => { sb.removeChannel(ch); clearInterval(iv); };
  }, [session, refreshUnread]);
  const refreshStats = useCallback(() => sb.rpc('trust_stats').then(({ data }) => data && setStats(data)), []);

  return (
    <Ctx.Provider value={{ session, user: session === undefined ? undefined : (session?.user || null), profile, priv, refreshProfile, toast, stats, refreshStats, settings, setSettings, unread, refreshUnread, isAdmin: profile?.role === 'admin' }}>
      {children}
      {APP && <AppLock />}
      <div className="toasts" aria-live="polite">{toasts.map(t => <div key={t.id} className={`toast ${t.tone}`}>{t.msg}</div>)}</div>
    </Ctx.Provider>
  );
}

const IC = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  bag: <><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" /><path d="M9 8a3 3 0 0 1 6 0" /></>,
  vault: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="12" cy="12" r="4" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M5 20c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
};
const Ico = ({ n, s = 24 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IC[n]}</svg>;
const Plus = ({ s = 26 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

// One navigation for the whole site: a side bar on wide screens, a bar at the bottom on phones.
function useNav() {
  const { user, unread, isAdmin } = useApp();
  const path = usePathname() || '/';
  const tab = useSearchParams()?.get('tab');
  const acct = user ? '/me/' : '/login/';
  const items = [
    ['/', 'בית', 'home', path === '/'],
    ['/market/', 'קנייה ומכירה', 'bag', path.startsWith('/market')],
    ['/deal/', 'עסקה חדשה', 'plus', path.startsWith('/deal')],
    ['/me/?tab=vaults', 'הכספות שלי', 'vault', (path.startsWith('/me') && (tab === 'vaults' || tab === 'home')) || path.startsWith('/vault') || path.startsWith('/join')],
    [acct, 'החשבון', 'user', (path.startsWith('/me') && tab !== 'vaults' && tab !== 'home') || /^\/(login|signup|onboarding|reset)/.test(path)],
  ];
  return { items, unread: user ? unread : 0, isAdmin, path };
}

function SideBar() {
  const { items, unread, isAdmin, path } = useNav();
  return (
    <aside className="sbar" aria-label="ניווט ראשי">
      <Link href="/" className="brand" aria-label="SafeSafe, דף הבית"><Mark /><span className="brand-word" dir="ltr">Safe<i>Safe</i></span></Link>
      <Link href="/deal/" className="sbar-new" aria-current={items[2][3] ? 'page' : undefined}><Plus s={20} />עסקה חדשה</Link>
      <nav>
        {items.filter(x => x[2] !== 'plus').map(([href, t, n, on]) => (
          <Link key={t} href={href} aria-current={on ? 'page' : undefined}><Ico n={n} />{t}{n === 'user' && unread > 0 && <span className="sbar-n" aria-label={`${unread} התראות חדשות`}>{unread > 9 ? '9+' : unread}</span>}</Link>
        ))}
        {isAdmin && <Link href="/admin/" aria-current={path.startsWith('/admin') ? 'page' : undefined}><Ico n="gear" />ניהול</Link>}
      </nav>
      <div className="sbar-foot">
        <Link href="/trust/">הגנה ושאלות נפוצות</Link>
        <span><Link href="/terms/">תקנון</Link> · <Link href="/privacy/">פרטיות</Link> · <Link href="/accessibility/">נגישות</Link></span>
        <small>גרסת הדגמה · התשלום מדומה</small>
      </div>
    </aside>
  );
}

function BottomBar() {
  const { items, unread } = useNav();
  return (
    <nav className="bbar" aria-label="ניווט ראשי">
      {items.map(([href, t, n, on]) => n === 'plus'
        ? <Link key={t} href={href} className="bbar-mid" onClick={tap} aria-current={on ? 'page' : undefined}><span><Plus /></span>{t}</Link>
        : <Link key={t} href={href} onClick={tap} aria-current={on ? 'page' : undefined}><i><Ico n={n} />{n === 'user' && unread > 0 && <b className="bbar-n" aria-label={`${unread} התראות חדשות`}>{unread > 9 ? '9+' : unread}</b>}</i>{t}</Link>)}
    </nav>
  );
}

export function Header() {
  return (
    <Suspense fallback={null}>
      <header className="mtop">
        <Link href="/" className="brand" aria-label="SafeSafe, דף הבית"><Mark size={28} /><span className="brand-word" dir="ltr">Safe<i>Safe</i></span></Link>
      </header>
      <SideBar />
    </Suspense>
  );
}

export function Footer() {
  return (
    <>
      {!APP && <ChatWidget />}
      <Suspense fallback={null}><BottomBar /></Suspense>
    </>
  );
}

function AppLock() {
  const [locked, setLocked] = useState(false);
  const [err, setErr] = useState('');
  const go = useCallback(async () => {
    setErr('');
    try { await unlock(); setLocked(false); } catch { setErr('לא נפתח. נסו שוב.'); }
  }, []);
  useEffect(() => {
    if (lockEnabled()) { setLocked(true); go(); }
    let off = () => {};
    onResumeAfter(60000, () => { if (lockEnabled()) { setLocked(true); go(); } }).then(f => { off = f; });
    return () => off();
  }, [go]);
  if (!locked) return null;
  return (
    <div className="applock" role="dialog" aria-modal="true" aria-label="האפליקציה נעולה">
      <Mark />
      <b dir="ltr" className="brand-word">Safe<i>Safe</i></b>
      <p>האפליקציה נעולה</p>
      <button className="btn lg" onClick={go}>פתיחה</button>
      {err && <small>{err}</small>}
    </div>
  );
}
