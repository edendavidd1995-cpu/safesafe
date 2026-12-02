'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { ils, num, dateRange, dShort, dTime, orderStatus, steps, CATS, ACTION_HE, FLAG_HE, off, daysUntil, initials, ago, feeSplit , VAULT_STATUS, ROLE_HE } from '@/lib/util';
import { useApp } from '@/components/App';
import { MCATS, ITEM_STATUS, DELIVERY_HE, photoUrl, fieldValue } from '@/lib/market';
import { Loading, Empty, Glyph } from '@/components/Bits';

const TABS = [['vaults', 'כספות ומחלוקות'], ['market', 'מודעות לבדיקה'], ['review', 'אימות זהות'], ['overview', 'סקירה'], ['users', 'משתמשים'], ['support', 'פניות תמיכה'], ['log', 'יומן פעולות'], ['settings', 'הגדרות ועמלה']];
const REJECT = ['האסמכתא לא תואמת לפרטים', 'הפריט לא ניתן להעברה לפי תנאי הספק', 'מחיר גבוה ממה ששולם', 'מסמך שכבר הועלה בעבר', 'חשד להונאה', 'פרטים חסרים'];

export default function Page() { return <Suspense fallback={<Loading />}><Admin /></Suspense>; }

function Admin() {
  const { user, isAdmin, profile, toast, refreshStats } = useApp();
  const tab = useSearchParams().get('tab') || 'vaults';
  const [d, setD] = useState(null);

  const load = useCallback(async () => {
    const O = '*, listing:listings(*), buyer:profiles!orders_buyer_id_fkey(id,display_name), seller:profiles!orders_seller_id_fkey(id,display_name,id_status)';
    const [l, o, ds, u, s, lg, docs, pv, ip] = await Promise.all([
      sb.from('listings').select('*, seller:profiles!listings_seller_id_fkey(*)').order('created_at', { ascending: false }),
      sb.from('orders').select(O).order('created_at', { ascending: false }),
      sb.from('disputes').select('*').order('created_at', { ascending: false }),
      sb.from('profiles').select('*').order('created_at', { ascending: false }),
      sb.from('support_messages').select('*, who:profiles!support_messages_thread_user_fkey(display_name)').order('created_at'),
      sb.from('audit_log').select('*, actor:profiles!audit_log_actor_id_fkey(display_name)').order('created_at', { ascending: false }).limit(200),
      sb.from('documents').select('*').order('created_at', { ascending: false }),
      sb.from('profile_private').select('id,legal_name,id_number,phone'),
      sb.from('items').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);
    setD({ listings: l.data || [], orders: o.data || [], disputes: ds.data || [], users: (u.data || []).map(x => ({ ...x, priv: (pv.data || []).find(p => p.id === x.id) })), support: s.data || [], log: lg.data || [], docs: docs.data || [], itemsPending: ip.count || 0 });
  }, []);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (user === undefined || (user && !profile)) return <Loading />;
  if (!isAdmin) return <div className="wrap" style={{ paddingTop: 40 }}><Empty>הדף הזה מיועד לצוות SafeSafe בלבד.</Empty></div>;
  if (!d) return <Loading label="טוען נתוני מערכת" />;

  const run = async (fn, args, msg) => { const { error } = await sb.rpc(fn, args); if (error) { toast(errText(error), 'bad'); return false; } toast(msg, 'ok'); refreshStats(); load(); return true; };
  const queue = d.listings.filter(l => l.status === 'pending_review');
  const open = d.disputes.filter(x => x.status === 'open');
  const idq = d.users.filter(u => u.id_status === 'pending');
  const unread = new Set(d.support.filter(m => !m.from_staff).map(m => m.thread_user));
  const lastStaff = {}; d.support.forEach(m => { if (m.from_staff) lastStaff[m.thread_user] = m.created_at; });
  const waiting = [...unread].filter(u => { const last = d.support.filter(m => m.thread_user === u).at(-1); return last && !last.from_staff; });
  const cnt = { market: d.itemsPending, listings: d.listings.filter(l => l.promoted && l.status === 'active').length, review: queue.length + idq.length, disputes: open.length, support: waiting.length, orders: d.orders.filter(o => flags(o).some(f => f[0] !== 'ok')).length };
  const ctx = { d, run, load, queue, open, idq, waiting };

  return (
    <div className="wrap dash">
      <nav className="side" aria-label="פאנל ניהול">
        <div className="me-id"><span className="avatar lg" style={{ background: 'var(--ink)' }}>⚙</span><div><b>פאנל ניהול</b><small>צוות SafeSafe</small></div></div>
        {TABS.map(([k, t]) => <Link key={k} href={`/admin/?tab=${k}`} aria-current={tab === k ? 'page' : undefined}><span>{t}</span>{cnt[k] ? <span className={`pill ${['review', 'disputes', 'support', 'market'].includes(k) ? 'hot' : ''}`}>{cnt[k]}</span> : null}</Link>)}
      </nav>
      <div className="dash-main">
        {tab === 'overview' && <Overview {...ctx} />}
        {tab === 'review' && <Review {...ctx} />}
        {tab === 'orders' && <Orders {...ctx} />}
        {tab === 'disputes' && <Disputes {...ctx} />}
        {tab === 'vaults' && <AdminVaults run={run} />}
        {tab === 'market' && <AdminMarket run={run} />}
        {tab === 'users' && <Users {...ctx} />}
        {tab === 'support' && <SupportAdmin {...ctx} />}
        {tab === 'log' && <Log {...ctx} />}
        {tab === 'listings' && <ActiveListings {...ctx} />}
        {tab === 'settings' && <Settings />}
      </div>
    </div>
  );
}

function flags(o) {
  const l = o.listing, f = []; if (!l || o.refunded || o.step >= 4) return f;
  const until = daysUntil(l.starts_on), age = (Date.now() - new Date(o.created_at)) / 864e5;
  if (o.frozen) f.push(['bad', o.frozen_reason || 'מוקפא']);
  if (o.step === 0 && age >= 2) f.push(['bad', `המוכר לא העביר כבר ${Math.floor(age)} ימים`]);
  if (o.step < 2 && until <= 3 && until >= 0) f.push(['warn', 'קרוב לתאריך ועוד לא אומת']);
  if (until < 0 && o.step < 3) f.push(['warn', 'התאריך עבר בלי אישור שימוש']);
  if (o.step === 3) f.push(['ok', 'ממתין לשחרור']);
  return f;
}

function Overview({ d, queue, open, idq, waiting }) {
  const live = d.orders.filter(o => !o.refunded && o.step < 4);
  const done = d.orders.filter(o => !o.refunded && o.step >= 4);
  const att = d.orders.filter(o => flags(o).some(f => f[0] !== 'ok'));
  const month = done.filter(o => new Date(o.released_at) > new Date(Date.now() - 30 * 864e5));
  return <>
    <div><h1>בוקר טוב</h1><p className="muted">{new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })} · זה מה שמחכה לטיפול.</p></div>
    <div className="stats">
      <div className="stat vault"><small>כסף בנאמנות כרגע</small><b className="mono">{ils(live.reduce((a, o) => a + o.price, 0))}</b><small>{live.length} עסקאות פתוחות</small></div>
      <div className="stat"><small>הכנסות מעמלות (מצטבר)</small><b className="mono">{ils(done.reduce((a, o) => a + o.fee, 0))}</b></div>
      <div className="stat"><small>עמלות ב-30 יום</small><b className="mono">{ils(month.reduce((a, o) => a + o.fee, 0))}</b></div>
      <div className="stat"><small>מחזור עסקאות</small><b className="mono">{ils(d.orders.filter(o => !o.refunded).reduce((a, o) => a + o.price, 0))}</b></div>
      <div className="stat"><small>מודעות פעילות</small><b className="mono">{num(d.listings.filter(l => l.status === 'active').length)}</b></div>
      <div className="stat"><small>משתמשים</small><b className="mono">{num(d.users.length)}</b></div>
    </div>
    <section className="card"><h3 style={{ marginBottom: 8 }}>דורש טיפול</h3>
      {queue.length > 0 && <div className="todo"><span><span className="chip warn">בדיקה</span> {queue.length} מודעות מחכות לאישור</span><Link className="btn sm ghost" href="/admin/?tab=review">לבדיקה</Link></div>}
      {idq.length > 0 && <div className="todo"><span><span className="chip warn">זהות</span> {idq.length} תעודות מזהות לאימות</span><Link className="btn sm ghost" href="/admin/?tab=review">לאימות</Link></div>}
      {open.map(x => { const o = d.orders.find(y => y.id === x.order_id); return <div className="todo" key={x.id}><span><span className="chip bad">מחלוקת</span> {o?.listing?.title}: {o?.buyer?.display_name} מול {o?.seller?.display_name}</span><Link className="btn sm ghost" href="/admin/?tab=disputes">להכרעה</Link></div>; })}
      {att.filter(o => !o.frozen).map(o => <div className="todo" key={o.id}><span><span className={`chip ${flags(o)[0][0]}`}>{flags(o)[0][1]}</span> {o.listing.title} · {o.ref}</span></div>)}
      {waiting.length > 0 && <div className="todo"><span><span className="chip signal">תמיכה</span> {waiting.length} פניות ממתינות לתשובה</span><Link className="btn sm ghost" href="/admin/?tab=support">למענה</Link></div>}
      {!queue.length && !idq.length && !open.length && !att.length && !waiting.length && <p className="muted">אין כרגע משהו שמחכה.</p>}
    </section>
  </>;
}

function DocLinks({ docs }) {
  const openDoc = async p => { const { data, error } = await sb.storage.from('documents').createSignedUrl(p, 120); if (!error) window.open(data.signedUrl, '_blank', 'noopener'); };
  if (!docs.length) return <span className="muted" style={{ fontSize: 14 }}>לא צורפו מסמכים</span>;
  return <div className="actions">{docs.map(x => <button key={x.id} className="btn sm ghost" onClick={() => openDoc(x.path)}>{x.duplicate_of ? '⚠ ' : ''}{x.kind === 'selfie' ? 'סלפי' : x.kind === 'identity' ? 'תעודה' : (x.file_name || 'מסמך')}</button>)}</div>;
}

function Review({ d, run, queue, idq }) {
  const [rej, setRej] = useState(null);
  const [why, setWhy] = useState(REJECT[0]);
  return <>
    <h1>בדיקת מודעות וזהויות</h1>
    <p className="muted" style={{ marginTop: -8 }}>מודעה מתפרסמת רק אחרי אישור. הבדיקות האוטומטיות עוזרות, ההחלטה שלך.</p>
    {idq.length > 0 && <section className="card stack"><h3>תעודות מזהות לאימות</h3>
      {idq.map(u => <div className="lrow" key={u.id}><span className="avatar">{initials(u.display_name)}</span><div className="grow"><b>{u.display_name}</b><span className="muted">{u.city || ''} · נרשם {ago(u.created_at)}</span><span className="muted">שם בתעודה: {u.priv?.legal_name || '—'} · ת״ז: <span dir="ltr" className="num">{u.priv?.id_number || '—'}</span> · טלפון: <span dir="ltr">{u.priv?.phone || '—'}</span></span><DocLinks docs={d.docs.filter(x => x.owner_id === u.id && ['identity', 'selfie'].includes(x.kind))} /></div>
        <div className="end"><button className="btn sm vault" onClick={() => run('admin_set_user', { p_user: u.id, p_field: 'id_status', p_value: 'verified' }, 'הזהות אומתה')}>אימות</button><button className="btn sm danger" onClick={() => run('admin_set_user', { p_user: u.id, p_field: 'id_status', p_value: 'rejected' }, 'נדחה')}>דחייה</button></div></div>)}
    </section>}
    {queue.length ? queue.map(l => {
      const s = l.seller || {}, docs = d.docs.filter(x => x.listing_id === l.id), until = daysUntil(l.starts_on);
      const ck = [
        [docs.some(x => x.kind === 'booking'), docs.some(x => x.kind === 'booking') ? 'צורפה אסמכתא' : 'לא צורפה אסמכתא'],
        [!l.flags.includes('duplicate_document') && !docs.some(x => x.duplicate_of), 'המסמך לא הועלה בעבר', 'n', 'מסמך זהה כבר הועלה בעבר'],
        [l.price <= l.original_price, l.price <= l.original_price ? `מחיר מתחת למקור (${off(l)}% הנחה)` : `מחיר מעל המקור (${ils(l.price)} מול ${ils(l.original_price)})`],
        [until > 2, until > 2 ? `בעוד ${until} ימים` : `בעוד ${Math.max(0, until)} ימים בלבד`],
        [s.id_status === 'verified', s.id_status === 'verified' ? 'זהות המוכר אומתה' : 'זהות המוכר עוד לא אומתה', 'i'],
        [s.phone_verified, s.phone_verified ? 'טלפון מאומת' : 'טלפון לא מאומת', 'i'],
      ];
      const bad = ck.filter(c => !c[0] && c[2] !== 'i').length;
      return (
        <article className="order" key={l.id}>
          <div className="order-head"><div><span className="kicker" style={{ margin: 0 }}>{CATS[l.category].one} · הוגש {ago(l.created_at)}</span><h3>{l.title}, {l.city}</h3>
            <div className="meta"><span className="num">{dateRange(l)}</span><span>{l.details}</span><span>מוכר: {s.display_name} · {s.sales_count} מכירות</span><span>נרכש: {l.provider}</span></div></div>
            <div className="actions"><span className="chip mono">{ils(l.price)}</span>{bad ? <span className="chip bad">{bad} בעיות</span> : <span className="chip ok">כל הבדיקות עברו</span>}{l.info_requested && <span className="chip warn">נשלחה בקשה למוכר</span>}</div></div>
          <ul className="ck">{ck.map((c, i) => <li key={i} className={c[0] ? 'y' : c[2] === 'i' ? 'i' : 'n'}><i>{c[0] ? '✓' : c[2] === 'i' ? 'i' : '✕'}</i>{!c[0] && c[3] ? c[3] : c[1]}</li>)}</ul>
          <DocLinks docs={docs} />
          {l.reason && <p className="muted">סיבה: {l.reason}</p>}
          {rej === l.id ? <div className="actions"><select value={why} onChange={e => setWhy(e.target.value)} style={{ width: 'auto' }} aria-label="סיבת דחייה">{REJECT.map(r => <option key={r}>{r}</option>)}</select>
            <button className="btn sm danger" onClick={async () => { if (await run('admin_review_listing', { p_listing: l.id, p_action: 'reject', p_reason: why }, 'נדחה והמוכר עודכן')) setRej(null); }}>דחייה</button><button className="btn sm ghost" onClick={() => setRej(null)}>ביטול</button></div>
            : <div className="actions"><button className="btn sm vault" onClick={() => run('admin_review_listing', { p_listing: l.id, p_action: 'approve' }, 'אושר ופורסם')}>אישור ופרסום</button><button className="btn sm ghost" onClick={() => run('admin_review_listing', { p_listing: l.id, p_action: 'request_info' }, 'נשלחה בקשה למוכר')}>בקשת אישור מהספק</button><button className="btn sm danger" onClick={() => setRej(l.id)}>דחייה</button></div>}
        </article>);
    }) : <Empty>אין מודעות שמחכות לבדיקה.</Empty>}
  </>;
}

function Orders({ d, run }) {
  const [f, setF] = useState('all');
  let list = d.orders;
  if (f === 'att') list = list.filter(o => flags(o).some(x => x[0] !== 'ok'));
  if (f === 'open') list = list.filter(o => !o.refunded && o.step < 4);
  if (f === 'done') list = list.filter(o => o.refunded || o.step >= 4);
  return <>
    <h1>כל העסקאות</h1>
    <div className="filters" style={{ margin: 0 }}>{[['all', 'הכל'], ['att', 'דורש טיפול'], ['open', 'בנאמנות'], ['done', 'הסתיימו']].map(([k, t]) => <button key={k} className="fchip" aria-pressed={f === k} onClick={() => setF(k)}>{t}</button>)}</div>
    <section className="card"><div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>עסקה</th><th>פריט</th><th>תאריך</th><th>קונה → מוכר</th><th>סכום</th><th>שלב</th><th>סטטוס</th><th>פעולות</th></tr></thead>
      <tbody>{list.map(o => {
        const l = o.listing, st = orderStatus(o), fl = flags(o), live = !o.refunded && o.step < 4;
        return <tr key={o.id}>
          <td><span className="mono">{o.ref}</span></td>
          <td><b>{l?.title}</b><div className="muted" style={{ fontSize: 13 }}>{l?.city}</div></td>
          <td className="num">{l && dShort(l.starts_on)}</td>
          <td>{o.buyer?.display_name} → {o.seller?.display_name}</td>
          <td className="mono">{ils(o.price)}</td>
          <td>{l && steps(l.category)[Math.min(o.step, 4)].t}</td>
          <td><div className="actions">{fl.length ? fl.map((x, i) => <span key={i} className={`chip ${x[0]}`}>{x[1]}</span>) : <span className={`chip ${st.tone}`}>{st.t}</span>}</div></td>
          <td><div className="actions">{live && <>
            {!o.frozen && o.step === 1 && <button className="btn sm" onClick={() => run('advance_order', { p_order: o.id }, 'סומן: אומת מול הספק')}>אימתתי מול הספק</button>}
            {!o.frozen && o.step === 3 && <button className="btn sm vault" onClick={() => run('advance_order', { p_order: o.id }, 'הכסף שוחרר')}>שחרור</button>}
            {o.frozen ? <button className="btn sm ghost" onClick={() => run('admin_freeze_order', { p_order: o.id, p_freeze: false }, 'העצירה הוסרה')}>הסרת עצירה</button>
              : <button className="btn sm danger" onClick={() => { const r = prompt('סיבת העצירה:', 'חשד שנבדק'); r && run('admin_freeze_order', { p_order: o.id, p_freeze: true, p_reason: r }, 'העסקה נעצרה'); }}>עצירה</button>}
            <button className="btn sm danger" onClick={() => { const r = prompt(`להחזיר ${o.price} ₪ לקונה? כתבו נימוק:`); r && run('admin_refund', { p_order: o.id, p_note: r }, 'הוחזר לקונה'); }}>החזר</button>
          </>}</div></td>
        </tr>;
      })}</tbody>
    </table></div></section>
  </>;
}

function Disputes({ d, run, open }) {
  const [note, setNote] = useState({});
  const [amt, setAmt] = useState({});
  return <>
    <h1>מחלוקות</h1>
    <p className="muted" style={{ marginTop: -8 }}>כל עוד מחלוקת פתוחה הכסף מוקפא. כל הכרעה נרשמת ביומן ונשלחת לשני הצדדים עם הנימוק.</p>
    {open.length ? open.map(x => {
      const o = d.orders.find(y => y.id === x.order_id); if (!o) return null;
      const docs = d.docs.filter(z => z.order_id === o.id);
      const go = (kind) => run('admin_resolve_dispute', { p_dispute: x.id, p_kind: kind, p_note: note[x.id] || '', p_amount: kind === 'partial' ? +(amt[x.id] || 0) : null }, 'ההכרעה נשמרה');
      return (
        <article className="order" key={x.id} style={{ borderColor: 'var(--bad)' }}>
          <div className="order-head"><div><h3>{o.listing.title}, {o.listing.city}</h3><div className="meta"><span className="mono">{o.ref}</span><span className="mono">{ils(o.price)} מוקפאים</span><span>נפתחה {ago(x.created_at)}</span></div></div><span className="chip bad">מוקפא</span></div>
          <div className="sides">
            <div className="side-box"><small>{x.opened_by === o.buyer_id ? 'קונה' : 'מוכר'} · {x.opened_by === o.buyer_id ? o.buyer?.display_name : o.seller?.display_name}</small><p>{x.claim}</p></div>
            <div className="side-box"><small>{x.opened_by === o.buyer_id ? 'מוכר' : 'קונה'} · {x.opened_by === o.buyer_id ? o.seller?.display_name : o.buyer?.display_name}</small><p>{x.response || <span className="muted">עוד לא הגיב.</span>}</p></div>
          </div>
          <DocLinks docs={docs} />
          <div className="row2">
            <div className="field"><label htmlFor={'n' + x.id}>נימוק ההכרעה (חובה)</label><input id={'n' + x.id} value={note[x.id] || ''} onChange={e => setNote({ ...note, [x.id]: e.target.value })} placeholder="למשל: המוכר לא הציג אישור מהמלון על שינוי השם" /></div>
            <div className="field"><label htmlFor={'a' + x.id}>סכום להחזר חלקי (₪)</label><input id={'a' + x.id} type="number" className="mono" value={amt[x.id] || ''} onChange={e => setAmt({ ...amt, [x.id]: e.target.value })} placeholder={`עד ${o.price - 1}`} /></div>
          </div>
          <div className="actions"><button className="btn sm vault" onClick={() => go('seller')}>שחרור מלא למוכר</button><button className="btn sm ghost" onClick={() => go('partial')}>החזר חלקי לקונה</button><button className="btn sm danger" onClick={() => go('buyer')}>החזר מלא לקונה</button></div>
        </article>);
    }) : <Empty>אין מחלוקות פתוחות.</Empty>}
  </>;
}

function Users({ d, run }) {
  const [q, setQ] = useState('');
  const list = d.users.filter(u => !q || u.display_name.includes(q) || (u.city || '').includes(q));
  return <>
    <h1>משתמשים</h1>
    <input type="search" placeholder="חיפוש לפי שם או עיר" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 360 }} aria-label="חיפוש משתמש" />
    <section className="card"><div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>משתמש</th><th>הצטרף</th><th>זהות</th><th>טלפון</th><th>מכירות</th><th>דירוג</th><th>מצב</th><th></th></tr></thead>
      <tbody>{list.map(u => <tr key={u.id}>
        <td><Link href={`/seller/?id=${u.id}`}><b>{u.display_name}</b></Link>{u.role === 'admin' && <span className="chip" style={{ marginInlineStart: 6 }}>מנהל</span>}<div className="muted" style={{ fontSize: 13 }}>{u.city}</div></td>
        <td className="num">{dShort(u.created_at)}</td>
        <td><span className={`chip ${{ verified: 'ok', pending: 'warn', rejected: 'bad' }[u.id_status] || ''}`}>{{ verified: 'מאומת', pending: 'בבדיקה', rejected: 'נדחה', none: 'לא הועלה' }[u.id_status]}</span></td>
        <td>{u.phone_verified ? '✓' : '—'}</td>
        <td className="mono">{u.sales_count}</td>
        <td className="mono">{u.rating_count ? `★${Number(u.rating_avg).toFixed(1)}` : '—'}</td>
        <td>{u.blocked ? <span className="chip bad">חסום</span> : <span className="chip ok">פעיל</span>}</td>
        <td>{u.role !== 'admin' && (u.blocked ? <button className="btn sm ghost" onClick={() => run('admin_set_user', { p_user: u.id, p_field: 'blocked', p_value: 'false' }, 'החסימה הוסרה')}>שחרור</button>
          : <button className="btn sm danger" onClick={() => confirm(`לחסום את ${u.display_name}? המודעות שלו יורדו.`) && run('admin_set_user', { p_user: u.id, p_field: 'blocked', p_value: 'true' }, 'המשתמש נחסם')}>חסימה</button>)}</td>
      </tr>)}</tbody>
    </table></div></section>
  </>;
}

function SupportAdmin({ d, load }) {
  const { user, toast } = useApp();
  const threads = [...new Set(d.support.map(m => m.thread_user))];
  const [sel, setSel] = useState(threads[0] || null);
  const [t, setT] = useState('');
  const msgs = d.support.filter(m => m.thread_user === sel);
  const send = async e => {
    e.preventDefault(); if (!t.trim()) return;
    const { error } = await sb.from('support_messages').insert({ thread_user: sel, sender_id: user.id, from_staff: true, body: t.trim() });
    if (error) return toast(errText(error), 'bad'); setT(''); load();
  };
  return <>
    <h1>פניות תמיכה</h1>
    {threads.length ? <div className="row2" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', alignItems: 'start' }}>
      <section className="card rows" style={{ padding: 12 }}>{threads.map(u => { const last = d.support.filter(m => m.thread_user === u).at(-1); return (
        <button key={u} className="lrow" style={{ background: sel === u ? 'var(--paper-2)' : 'none', border: 0, textAlign: 'start', cursor: 'pointer', padding: 10, borderRadius: 4 }} onClick={() => setSel(u)}>
          <div className="grow"><b>{last.who?.display_name}</b><span className="muted" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{last.body}</span></div>{!last.from_staff && <span className="pill hot">!</span>}</button>); })}</section>
      <section className="card stack">
        <div className="chat">{msgs.map(m => <div key={m.id} className={`bubble ${m.from_staff ? 'me' : 'staff'}`}>{m.body}<time>{dTime(m.created_at)}</time></div>)}</div>
        <form className="composer" onSubmit={send}><input value={t} onChange={e => setT(e.target.value)} placeholder="תשובה…" aria-label="תשובה" /><button className="btn">שליחה</button></form>
      </section>
    </div> : <Empty>אין פניות.</Empty>}
  </>;
}

function Log({ d }) {
  return <>
    <h1>יומן פעולות</h1>
    <p className="muted" style={{ marginTop: -8 }}>כל פעולה במערכת נרשמת כאן. חשוב לשקיפות, וגם אם תהיה פנייה משפטית.</p>
    <section className="card"><div className="feed">{d.log.map(e => <div key={e.id} style={{ gridTemplateColumns: '120px 1fr' }}><time>{dTime(e.created_at)}</time><span><b>{ACTION_HE[e.action] || e.action}</b> · {e.detail}{e.actor ? <span className="muted"> · {e.actor.display_name}</span> : ''}</span></div>)}</div></section>
  </>;
}

function ActiveListings({ d, run }) {
  const [q, setQ] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const list = d.listings.filter(l => l.status === 'active' && l.starts_on >= today && (!q || (l.title + l.city).includes(q)))
    .sort((a, b) => (b.promoted ? 1 : 0) - (a.promoted ? 1 : 0) || a.starts_on.localeCompare(b.starts_on));
  return <>
    <h1>מודעות פעילות</h1>
    <p className="muted" style={{ marginTop: -8 }}>מודעה מקודמת מופיעה ראשונה בקטגוריה ובחיפוש, עם תווית "מקודם". זה הבסיס לשירות קידום בתשלום בעתיד.</p>
    <input type="search" placeholder="חיפוש לפי שם או עיר" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 360 }} aria-label="חיפוש מודעה" />
    <section className="card"><div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>מודעה</th><th>קטגוריה</th><th>תאריך</th><th>מוכר</th><th>מחיר</th><th>סטטוס</th><th></th></tr></thead>
      <tbody>{list.map(l => <tr key={l.id}>
        <td><b>{l.title}</b><div className="muted" style={{ fontSize: 13 }}>{l.city}</div></td>
        <td>{CATS[l.category].he}</td>
        <td className="num">{dShort(l.starts_on)}</td>
        <td>{l.seller?.display_name}</td>
        <td className="num">{ils(l.price)}</td>
        <td><div className="actions">{l.promoted && <span className="chip vault">מקודם</span>}{l.doc_verified ? <span className="chip ok">מסמך נבדק</span> : <span className="chip warn">מסמך בבדיקה</span>}</div></td>
        <td><div className="actions">
          <button className="btn sm ghost" onClick={() => run('admin_promote_listing', { p_listing: l.id, p_on: !l.promoted }, l.promoted ? 'הקידום הוסר' : 'המודעה קודמה')}>{l.promoted ? 'הסרת קידום' : 'קידום'}</button>
          <button className="btn sm danger" onClick={() => confirm(`להוריד את "${l.title}" מהאתר?`) && run('admin_review_listing', { p_listing: l.id, p_action: 'unpublish' }, 'המודעה הורדה')}>הורדה</button>
        </div></td>
      </tr>)}</tbody>
    </table></div></section>
  </>;
}

function Settings() {
  const { settings, setSettings, toast } = useApp();
  const [pct, setPct] = useState(settings?.fee_pct ?? 10);
  const [payer, setPayer] = useState(settings?.fee_payer ?? 'seller');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (settings) { setPct(settings.fee_pct); setPayer(settings.fee_payer); } }, [settings]);
  const ex = feeSplit(1000, { fee_pct: pct, fee_payer: payer });
  const save = async () => {
    setBusy(true);
    const { error } = await sb.rpc('admin_update_settings', { p_fee_pct: +pct, p_fee_payer: payer });
    setBusy(false);
    if (error) return toast(errText(error), 'bad');
    setSettings({ fee_pct: +pct, fee_payer: payer }); toast('העמלה עודכנה', 'ok');
  };
  return <>
    <h1>הגדרות ועמלה</h1>
    <section className="card stack">
      <h3>עמלת עסקה</h3>
      <p className="muted">השינוי חל רק על עסקאות חדשות. עסקאות שכבר שולמו נשארות עם העמלה שהייתה בזמן התשלום.</p>
      <div className="row2">
        <div className="field"><label htmlFor="fp">אחוז עמלה</label><input id="fp" type="number" min="0" max="30" step="0.5" className="mono" value={pct} onChange={e => setPct(e.target.value)} /></div>
        <div className="field"><label htmlFor="fw">מי משלם</label><select id="fw" value={payer} onChange={e => setPayer(e.target.value)}><option value="seller">המוכר</option><option value="buyer">הקונה</option><option value="split">חצי-חצי</option></select></div>
      </div>
      <div className="note">דוגמה לפריט במחיר ₪1,000: הקונה משלם <b className="num">{ils(1000 + ex.buyer)}</b>, המוכר מקבל <b className="num">{ils(1000 - ex.seller)}</b>, וההכנסה שלך <b className="num">{ils(ex.total)}</b>.</div>
      <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={save}>{busy ? 'שומר…' : 'שמירה'}</button>
    </section>
    <section className="card stack">
      <h3>תהליכים אוטומטיים</h3>
      <p className="muted">רצים כל 15 דקות, גם כשאף אחד לא מחובר:</p>
      <ul className="vchecks">
        <li><i>✓</i>המוכר לא העביר תוך 48 שעות מהתשלום: החזר מלא אוטומטי לקונה.</li>
        <li><i>✓</i>התאריך עבר, ההעברה אומתה ולא דווחה בעיה: השימוש נרשם אוטומטית.</li>
        <li><i>✓</i>24 שעות אחרי השימוש בלי מחלוקת: הכסף משתחרר למוכר (רק אם הזהות שלו אומתה).</li>
      </ul>
    </section>
  </>;
}

function AdminVaults({ run }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => sb.from('vault_deals').select('*, parties:vault_parties(role, who:profiles(display_name))').order('updated_at', { ascending: false }).then(({ data }) => setRows(data || [])), []);
  useEffect(() => { load(); }, [load]);
  if (rows === null) return <Loading />;
  const disputed = rows.filter(r => r.status === 'disputed');
  const decide = async (r, outcome) => {
    const note = prompt(outcome === 'release' ? 'נימוק לשחרור הכסף למקבל:' : 'נימוק להחזרת הכסף למשלם:'); if (!note) return;
    if (await run('vault_admin_resolve', { p_deal: r.id, p_outcome: outcome, p_note: note }, 'ההכרעה נשמרה')) load();
  };
  const sum = s => rows.filter(r => s.includes(r.status)).reduce((a, r) => a + r.amount, 0);
  return <>
    <h1>כספות</h1>
    <div className="numbers" style={{ marginBottom: 20 }}>
      <div><b>{ils(sum(['locked', 'releasing', 'disputed']))}</b><small>נעול בכספות עכשיו</small></div>
      <div><b>{rows.filter(r => ['locked', 'releasing'].includes(r.status)).length}</b><small>כספות נעולות</small></div>
      <div><b>{disputed.length}</b><small>מחלוקות פתוחות</small></div>
      <div><b>{rows.length}</b><small>עסקאות בסך הכול</small></div>
    </div>
    {disputed.length > 0 && <><h2 style={{ fontSize: 22, margin: '8px 0 10px' }}>מחלוקות להכרעה</h2>
      {disputed.map(r => <div className="lrow" key={r.id}><div className="grow"><b>{r.title} · {ils(r.amount)}</b><span className="muted">{r.vault_no} · {r.parties.map(p => `${ROLE_HE[p.role]}: ${p.who?.display_name || '—'}`).join(' · ')}</span><Link className="link" href={`/vault/?id=${r.id}`}>לעמוד העסקה</Link></div>
        <div className="actions"><button className="btn sm vault" onClick={() => decide(r, 'release')}>שחרור למקבל</button><button className="btn sm ghost" onClick={() => decide(r, 'refund')}>החזר למשלם</button></div></div>)}</>}
    <h2 style={{ fontSize: 22, margin: '20px 0 10px' }}>כל העסקאות</h2>
    {rows.map(r => <Link key={r.id} href={`/vault/?id=${r.id}`} className="lrow" style={{ textDecoration: 'none', color: 'inherit' }}><div className="grow"><b>{r.title}</b><span className="muted">{r.vault_no || r.code} · {(VAULT_STATUS[r.status] || [r.status])[0]}</span></div><b className="num">{ils(r.amount)}</b></Link>)}
  </>;
}

const ITEM_REJECT = ['חסרים מסמכים שמוכיחים בעלות או הזמנה', 'התמונות לא ברורות או לא של הפריט', 'התיאור חסר או לא תואם למסמכים', 'המחיר גבוה ממה ששולם', 'פריט אסור למכירה'];
function AdminMarket({ run }) {
  const [rows, setRows] = useState(null);
  const [docs, setDocs] = useState([]);
  const [proofOk, setProofOk] = useState({});
  const [filter, setFilter] = useState('pending');
  const load = useCallback(async () => {
    const { data } = await sb.from('items').select('*, seller:profiles!items_seller_id_fkey(id,display_name,id_status,phone_verified,sales_count,created_at)').order('created_at', { ascending: false });
    setRows(data || []);
    const ids = (data || []).map(r => r.id);
    if (ids.length) { const { data: dd } = await sb.from('documents').select('*').in('item_id', ids); setDocs(dd || []); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (rows === null) return <Loading />;
  const list = rows.filter(r => filter === 'all' || r.status === filter);
  const decide = async (r, ok) => {
    let reason = null;
    if (!ok) { reason = prompt('סיבת הדחייה (המוכר יראה אותה):\n' + ITEM_REJECT.map((x, i) => `${i + 1}. ${x}`).join('\n'), ITEM_REJECT[0]); if (!reason) return; if (/^[1-5]$/.test(reason.trim())) reason = ITEM_REJECT[+reason - 1]; }
    if (await run('item_review', { p_item: r.id, p_ok: ok, p_reason: reason, p_proof_ok: !!proofOk[r.id] }, ok ? 'המודעה פורסמה' : 'המוכר קיבל בקשה לתיקון')) load();
  };
  return <>
    <h1>מודעות</h1>
    <p className="muted" style={{ marginTop: -8 }}>מודעה עולה לאוויר רק אחרי אישור. בדקו שהתמונות, התיאור והמסמכים מתאימים זה לזה.</p>
    <div className="vh-filter">{[['pending', 'לבדיקה'], ['active', 'באוויר'], ['reserved', 'בכספת'], ['rejected', 'נדחו'], ['all', 'הכול']].map(([k, t]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t} ({k === 'all' ? rows.length : rows.filter(r => r.status === k).length})</button>)}</div>
    {list.length ? list.map(r => {
      const c = MCATS[r.category] || MCATS.other, s = r.seller || {}, dd = docs.filter(x => x.item_id === r.id);
      const ck = [
        [r.photos.length > 0, `${r.photos.length} תמונות`],
        [dd.length > 0 || !c.needProof, dd.length ? `${dd.length} מסמכים צורפו` : c.needProof ? 'לא צורפו מסמכים (חובה בקטגוריה)' : 'לא צורפו מסמכים'],
        [!dd.some(x => x.duplicate_of), dd.some(x => x.duplicate_of) ? 'מסמך זהה כבר הועלה בעבר' : 'המסמכים לא הועלו בעבר'],
        [!r.original_price || r.price <= r.original_price, r.original_price ? `שולם ${ils(r.original_price)}, מבוקש ${ils(r.price)}` : 'לא צוין מחיר מקור'],
        [s.id_status === 'verified', s.id_status === 'verified' ? 'זהות המוכר אומתה' : 'זהות המוכר עוד לא אומתה'],
      ];
      return <article className="order" key={r.id}>
        <div className="order-head"><div><span className="kicker" style={{ margin: 0 }}>{c.he} · {ago(r.created_at)} · {(ITEM_STATUS[r.status] || [r.status])[0]}</span><h3><Link href={`/market/item/?id=${r.id}`}>{r.title}</Link></h3>
          <div className="meta"><span>מוכר: {s.display_name} · {s.sales_count || 0} מכירות</span>{r.city && <span>{r.city}</span>}<span>{r.delivery.map(x => DELIVERY_HE[x]).join(', ')}</span></div></div>
          <div className="actions"><span className="chip mono">{ils(r.price)}</span></div></div>
        <div className="mk-adm-photos">{r.photos.map(p => <a key={p} href={photoUrl(p)} target="_blank" rel="noopener"><img src={photoUrl(p)} alt="" /></a>)}</div>
        <p style={{ whiteSpace: 'pre-line', fontSize: 15 }}>{r.description}</p>
        {Object.keys(r.details || {}).length > 0 && <p className="muted" style={{ fontSize: 14 }}>{c.fields.filter(f => r.details[f[0]]).map(f => `${f[1]}: ${fieldValue(f, r.details[f[0]])}`).join(' · ')}</p>}
        <ul className="ck">{ck.map((x, i) => <li key={i} className={x[0] ? 'y' : 'n'}><i>{x[0] ? '✓' : '✕'}</i>{x[1]}</li>)}</ul>
        <DocLinks docs={dd.map(x => ({ ...x, file_name: `${x.label || 'מסמך'}: ${x.file_name}` }))} />
        {r.reject_reason && <p className="muted">סיבת דחייה קודמת: {r.reject_reason}</p>}
        {['pending', 'rejected', 'active'].includes(r.status) && <div className="actions">
          {r.status !== 'active' && <label className="check" style={{ alignItems: 'center' }}><input type="checkbox" checked={!!proofOk[r.id]} onChange={e => setProofOk({ ...proofOk, [r.id]: e.target.checked })} /> המסמכים נבדקו ותקינים</label>}
          {r.status !== 'active' && <button className="btn sm vault" onClick={() => decide(r, true)}>אישור ופרסום</button>}
          <button className="btn sm danger" onClick={() => decide(r, false)}>{r.status === 'active' ? 'הורדה ובקשת תיקון' : 'דחייה'}</button>
        </div>}
      </article>;
    }) : <Empty>אין מודעות ברשימה הזו.</Empty>}
  </>;
}
