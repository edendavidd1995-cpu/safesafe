'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { dTime } from '@/lib/util';

const HELLO = 'שלום! כאן צוות SafeSafe. כתבו לנו כל שאלה על עסקה, מודעה או אימות חשבון. אם זה על עסקה פתוחה, ציינו את מספר הכספת.';
const SEEN = 'ss_chat_seen';

// Floating support chat, on every page except the admin panel.
export function ChatWidget() {
  const { user, toast } = useApp();
  const path = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState(null);
  const [t, setT] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await sb.from('support_messages').select('*').eq('thread_user', user.id).order('created_at');
    setMsgs(data || []);
  }, [user]);

  useEffect(() => {
    if (!user) { setMsgs(null); return; }
    load();
    const ch = sb.channel('chatw-' + user.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `thread_user=eq.${user.id}` }, load).subscribe();
    const iv = setInterval(load, 20000);
    return () => { sb.removeChannel(ch); clearInterval(iv); };
  }, [user, load]);

  useEffect(() => { if (open && box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs, open]);

  const lastStaff = (msgs || []).filter(m => m.from_staff).at(-1);
  let seen = 0; try { seen = Number(localStorage.getItem(SEEN) || 0); } catch {}
  const unread = !open && lastStaff && new Date(lastStaff.created_at).getTime() > seen;
  useEffect(() => { if (open && lastStaff) { try { localStorage.setItem(SEEN, String(new Date(lastStaff.created_at).getTime())); } catch {} } }, [open, lastStaff]);

  if (path.startsWith('/admin')) return null;

  const send = async e => {
    e.preventDefault(); if (!t.trim() || busy) return;
    setBusy(true);
    const { error } = await sb.from('support_messages').insert({ thread_user: user.id, sender_id: user.id, body: t.trim() });
    setBusy(false);
    if (error) return toast(errText(error), 'bad');
    setT(''); load();
  };

  return (
    <>
      {open && <div className="cw-panel" role="dialog" aria-label="צ׳אט עם SafeSafe">
        <div className="cw-head"><div><b>צ׳אט עם SafeSafe</b><small>הצוות עונה בימי עסקים</small></div><button className="cw-x" onClick={() => setOpen(false)} aria-label="סגירת הצ׳אט">✕</button></div>
        <div className="cw-body" ref={box}>
          <div className="bubble staff">{HELLO}<time>צוות SafeSafe</time></div>
          {user && msgs && msgs.map(m => <div key={m.id} className={`bubble ${m.from_staff ? 'staff' : 'me'}`}>{m.body}<time>{dTime(m.created_at)}{m.from_staff ? ' · צוות' : ''}</time></div>)}
          {!user && <div className="cw-guest">
            <b>שאלות נפוצות</b>
            <Link href="/trust/#faq" onClick={() => setOpen(false)}>מי מחזיק את הכסף?</Link>
            <Link href="/trust/#disputes" onClick={() => setOpen(false)}>מה עושים כשמשהו משתבש?</Link>
            <Link href="/#how" onClick={() => setOpen(false)}>איך עסקה עובדת?</Link>
          </div>}
        </div>
        {user
          ? <form className="cw-compose" onSubmit={send}><input value={t} onChange={e => setT(e.target.value)} placeholder="כתבו הודעה…" aria-label="הודעה" maxLength={2000} /><button className="btn" disabled={busy}>שליחה</button></form>
          : <div className="cw-compose"><Link href={`/login/?next=${encodeURIComponent(path)}`} className="btn block" onClick={() => setOpen(false)}>כניסה כדי לכתוב לנו</Link></div>}
      </div>}
      <button className="cw-btn" onClick={() => setOpen(o => !o)} aria-label={open ? 'סגירת הצ׳אט' : 'פתיחת צ׳אט עם התמיכה'} aria-expanded={open}>
        {open
          ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          : <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" /><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" /></svg>}
        {!open && <span className="cw-label">צ׳אט</span>}
        {unread && <span className="cw-dot" aria-label="הודעה חדשה" />}
      </button>
    </>
  );
}
