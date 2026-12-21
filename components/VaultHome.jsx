'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { sb } from '@/lib/supabase';
import { useApp } from './App';
import { Loading, Empty } from './Bits';
import { ils, dTime, ago, timeLeft, vaultFees, VAULT_STATUS, ROLE_HE, DEAL_TYPES } from '@/lib/util';

const ICON = { realestate: '🏢', vehicle: '🚗', b2b: '💼', goods: '📦', service: '🔨', deposit: '🔑', loan: '🤝', other: '◎' };
const PROGRESS = { invited: 10, negotiating: 25, awaiting_payment: 40, locked: 70, releasing: 85, disputed: 70, released: 95, withdrawn: 100, refunded: 100, cancelled: 0, rejected: 0 };
const ACTIVE = ['invited', 'negotiating', 'awaiting_payment', 'locked', 'releasing', 'disputed', 'released'];

// One fetch for everything the personal area shows.
export function useMyVaults() {
  const { user } = useApp();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: mine } = await sb.from('vault_parties').select('role, approved_version, release_ok, deal:vault_deals(*, parties:vault_parties(role, user_id, approved_version, release_ok, who:profiles(display_name)))').eq('user_id', user.id).order('id', { ascending: false });
      const rows = (mine || []).filter(r => r.deal);
      const ids = rows.map(r => r.deal.id);
      const { data: ev } = ids.length ? await sb.from('vault_events').select('*, actor:profiles(display_name)').in('deal_id', ids).order('created_at', { ascending: false }).limit(40) : { data: [] };
      setData({ rows, events: ev || [] });
    })();
  }, [user]);
  return data;
}

function todo(r, uid) {
  const d = r.deal, open = ['invited', 'negotiating'].includes(d.status);
  const other = d.parties.find(p => p.user_id !== uid && p.role !== 'third');
  if (d.status === 'invited' && d.created_by === uid && !other?.user_id) return ['הצד השני עוד לא הצטרף. שלחו לו את הקוד', 'שליחת קוד'];
  if (open && r.approved_version !== d.version) return [d.version > 1 ? 'הוצעו תנאים חדשים. עברו ואשרו' : 'עברו על התנאים ואשרו', 'לאישור'];
  if (d.status === 'awaiting_payment' && r.role === 'payer') return [`נפתח חשבון כספת. הפקידו ${ils(vaultFees(d).pays)}`, 'להפקדה'];
  const unlocked = d.release_at && (new Date(d.release_at) <= new Date() || d.early_release);
  if (['locked', 'releasing'].includes(d.status) && unlocked && !r.release_ok) return ['קיבלתם? בדקו ואשרו שחרור', 'אישור שחרור'];
  if (d.status === 'released' && r.role === 'payee') return [`שוחרר אליך ${ils(vaultFees(d).gets)}. אפשר למשוך`, 'משיכה'];
  return null;
}

function other(r, uid) { const p = r.deal.parties.find(x => x.user_id && x.user_id !== uid && x.role !== 'third'); return p?.who?.display_name; }

export function VaultCard({ r, uid }) {
  const d = r.deal, [st, tone] = VAULT_STATUS[d.status] || [d.status, ''];
  const left = d.status === 'locked' && d.release_at ? timeLeft(d.release_at) : null;
  const o = other(r, uid);
  return (
    <Link href={`/vault/?id=${d.id}`} className="vc">
      <div className="vc-top"><span className="vc-ic">{ICON[d.deal_type] || '◎'}</span><div><b>{d.title}</b><small>{ROLE_HE[r.role]}{o ? ` · מול ${o}` : ''}</small></div><b className="num">{ils(d.amount)}</b></div>
      <div className="vc-mid"><span className={`chip ${tone}`}>{left ? `נעול · עוד ${left}` : st}</span>{d.vault_no && <small dir="ltr">{d.vault_no}</small>}</div>
      <div className="vc-bar"><i style={{ width: `${PROGRESS[d.status] ?? 0}%` }} /></div>
    </Link>
  );
}

export function VaultHome() {
  const { user, profile } = useApp();
  const data = useMyVaults();
  if (!data) return <Loading />;
  const { rows, events } = data;
  const held = rows.filter(r => ['locked', 'releasing', 'disputed'].includes(r.deal.status)).reduce((a, r) => a + r.deal.amount, 0);
  const avail = rows.filter(r => r.role === 'payee' && r.deal.status === 'released').reduce((a, r) => a + vaultFees(r.deal).gets, 0);
  const active = rows.filter(r => ACTIVE.includes(r.deal.status));
  const todos = rows.map(r => [r, todo(r, user.id)]).filter(([, t]) => t);
  const first = profile.display_name?.split(' ')[0] || '';
  return (
    <div className="vh">
      <div className="vh-bal">
        <div className="vh-hi">שלום {first}</div>
        <small>בכספות שלך</small>
        <b className="num">{ils(held)}</b>
        <small>{active.length} עסקאות פעילות{avail ? ` · ${ils(avail)} זמינים למשיכה` : ''}</small>
        <div className="vh-acts"><Link href="/deal/" className="w">+ עסקה חדשה</Link><Link href="/join/">הצטרפות עם קוד</Link>{avail > 0 && <Link href="/me/?tab=vaults">משיכה</Link>}</div>
      </div>
      <div className="vh-grid">
        <div className="vh-col">
          {todos.length > 0 && <section className="vh-todo"><h2>⚠ דורש פעולה ממך ({todos.length})</h2>
            {todos.map(([r, [t, cta]]) => <Link key={r.deal.id} href={`/vault/?id=${r.deal.id}`} className="vh-todo-row"><span><b>{r.deal.title}</b> · {t}</span><span className="btn vault sm">{cta}</span></Link>)}</section>}
          <div className="vh-h"><h2>הכספות שלי</h2><Link href="/me/?tab=vaults" className="link">לכל הכספות</Link></div>
          {active.length ? <div className="vh-cards">{active.slice(0, 6).map(r => <VaultCard key={r.deal.id} r={r} uid={user.id} />)}</div>
            : <Empty>אין עסקאות פעילות. <Link href="/deal/" className="link">פתיחת עסקה בטוחה</Link></Empty>}
        </div>
        <aside className="vh-col">
          <section className="vh-box"><h2>פעילות אחרונה</h2>
            {events.length ? <ul className="vh-feed">{events.slice(0, 8).map(e => <li key={e.id}><span>{e.action === 'funded' ? '🔒' : e.action === 'released' ? '✓' : e.action === 'receipt' ? '📎' : e.action === 'disputed' ? '⚠' : '•'}</span><div><b>{e.detail}</b><small>{rows.find(r => r.deal.id === e.deal_id)?.deal.title} · {ago(e.created_at)}</small></div></li>)}</ul> : <p className="muted">עוד אין פעילות.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function VaultList() {
  const { user } = useApp();
  const data = useMyVaults();
  const [f, setF] = useState('active');
  if (!data) return <Loading />;
  const act = data.rows.filter(r => ACTIVE.includes(r.deal.status)), done = data.rows.filter(r => !ACTIVE.includes(r.deal.status));
  const list = f === 'active' ? act : done;
  return <>
    <h1 className="acc-h1">הכספות שלי</h1>
    <div className="seg vh-seg" role="group">{[['active', `פעילות (${act.length})`], ['done', `הסתיימו (${done.length})`]].map(([k, t]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{t}</button>)}</div>
    {list.length ? <div className="vh-cards">{list.map(r => <VaultCard key={r.deal.id} r={r} uid={user.id} />)}</div> : <Empty>{f === 'active' ? <>אין כספות פעילות. <Link href="/deal/" className="link">לפתוח עסקה חדשה</Link></> : 'אין עסקאות שהסתיימו.'}</Empty>}
    <p className="vh-join">קיבלתם קוד מהצד השני? <Link href="/join/" className="link">הצטרפות עם קוד</Link></p>
  </>;
}

export function Activity() {
  const data = useMyVaults();
  const [f, setF] = useState('all');
  const tx = useMemo(() => {
    if (!data) return [];
    const out = [];
    for (const r of data.rows) {
      const d = r.deal, fee = vaultFees(d);
      if (r.role === 'payer' && d.funded_at) out.push({ k: 'deposit', at: d.funded_at, t: 'הפקדה לכספת', s: d.title, v: -fee.pays, id: d.id });
      if (r.role === 'payer' && d.status === 'refunded') out.push({ k: 'refund', at: d.updated_at, t: 'החזר מהכספת', s: d.title, v: fee.pays, id: d.id });
      if (r.role === 'payee' && ['released', 'withdrawn'].includes(d.status) && d.released_at) out.push({ k: 'release', at: d.released_at, t: 'שוחרר אליך', s: d.title, v: fee.gets, id: d.id });
      if (r.role === 'payee' && d.withdrawn_at) out.push({ k: 'withdraw', at: d.withdrawn_at, t: 'משיכה', s: `${d.title} · ${{ bank: 'לבנק', bit: 'ל-Bit', card: 'לכרטיס' }[d.withdraw_method] || ''}`, v: -fee.gets, id: d.id });
    }
    return out.sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [data]);
  if (!data) return <Loading />;
  const list = tx.filter(x => f === 'all' || x.k === f);
  return <>
    <h1>פעולות ותנועות</h1>
    <div className="vh-filter">{[['all', 'הכול'], ['deposit', 'הפקדות'], ['release', 'שחרורים'], ['withdraw', 'משיכות'], ['refund', 'החזרים']].map(([k, t]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{t}</button>)}</div>
    {list.length ? <div className="vh-tx">{list.map((x, i) => (
      <Link key={i} href={`/vault/?id=${x.id}`} className="vh-txr"><span className="vc-ic">{{ deposit: '🔒', refund: '↩', release: '✓', withdraw: '₪' }[x.k]}</span><div><b>{x.t}</b><small>{x.s} · {dTime(x.at)}</small></div><b className={`num ${x.v > 0 ? 'pos' : ''}`} dir="ltr">{x.v > 0 ? '+' : '−'}{ils(Math.abs(x.v))}</b></Link>
    ))}</div> : <Empty>עוד אין תנועות.</Empty>}
    <h2 style={{ fontSize: 20, margin: '28px 0 12px' }}>כל הפעילות</h2>
    <ul className="vh-feed">{data.events.map(e => <li key={e.id}><span>•</span><div><b>{e.detail}</b><small>{e.actor?.display_name ? `${e.actor.display_name} · ` : ''}{dTime(e.created_at)}</small></div></li>)}</ul>
  </>;
}
