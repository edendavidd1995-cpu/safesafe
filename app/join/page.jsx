'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { Loading } from '@/components/Bits';
import { DETAIL_LABELS } from '@/lib/dealTypes';
import { fmtPct } from '@/lib/util';
import { DEAL_TYPES, FEE_PAYER_HE, ROLE_HE, ils, needsOnboarding } from '@/lib/util';

export default function Page() { return <Suspense fallback={<Loading />}><Join /></Suspense>; }

// Invite link / code: the other side registers, then sees the deal and joins.
function Join() {
  const { user, profile, toast } = useApp();
  const router = useRouter();
  const [code, setCode] = useState(useSearchParams().get('code') || '');
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (code) try { localStorage.setItem('ss_join', code.toUpperCase()); } catch {} }, [code]);
  const look = async () => {
    setErr(''); if (!user) return;
    const { data, error } = await sb.rpc('vault_preview', { p_code: code });
    if (error) return setErr(errText(error));
    if (!data) return setErr('לא מצאנו עסקה עם הקוד הזה');
    if (data.is_party) return router.replace(`/vault/?id=${data.id}`);
    setP(data);
  };
  useEffect(() => { if (user && code.length >= 6) look(); }, [user]); // eslint-disable-line

  const join = async () => {
    if (needsOnboarding(profile)) return router.push('/onboarding/');
    setBusy(true); const { data, error } = await sb.rpc('vault_join', { p_code: code }); setBusy(false);
    if (error) return setErr(errText(error));
    try { localStorage.removeItem('ss_join'); } catch {}
    toast('הצטרפת לעסקה', 'ok'); router.replace(`/vault/?id=${data}`);
  };

  const next = encodeURIComponent(`/join/?code=${code}`);
  return (
    <div className="wrap ob">
      <div className="page-head" style={{ borderBottom: 0 }}><span className="kicker">הזמנה לעסקה בטוחה</span><h1>הוזמנת לעסקה בכספת</h1></div>
      {!user ? (
        <div className="ob-card">
          <p>כדי לראות את פרטי העסקה צריך חשבון מאומת ב-SafeSafe. זה לוקח שתי דקות.</p>
          <div className="actions"><Link href={`/login/?next=${next}`} className="btn vault lg">הרשמה או כניסה</Link></div>
          {code && <small className="muted">קוד העסקה: <b dir="ltr" className="num">{code}</b></small>}
        </div>
      ) : !p ? (
        <div className="ob-card">
          <div className="field"><label htmlFor="c">קוד העסקה</label><input id="c" dir="ltr" className="num" maxLength={8} value={code} onChange={e => setCode(e.target.value.toUpperCase())} style={{ letterSpacing: '.3em', fontSize: 22, textAlign: 'center' }} /></div>
          <div className="err" role="alert">{err}</div>
          <button className="btn vault lg" onClick={look}>הצגת העסקה</button>
        </div>
      ) : (
        <div className="ob-card">
          <span className="chip">{DEAL_TYPES[p.deal_type]}</span>
          <h2>{p.title}</h2>
          <p className="muted"><b>{p.by}</b> מזמין/ה אותך לעסקה בתפקיד <b>{ROLE_HE[p.my_role] || '—'}</b>.</p>
          {p.purpose && <p>{p.purpose}</p>}
          <dl className="vd-terms">
            <div><dt>סכום</dt><dd className="num">{ils(p.amount)}</dd></div>
            {Object.entries(p.details || {}).map(([k, v]) => <div key={k}><dt>{DETAIL_LABELS[k] || k}</dt><dd>{String(v)}</dd></div>)}
            {(p.milestones || []).length ? <div><dt>תשלום</dt><dd>{p.milestones.length} שלבים</dd></div> : <div><dt>זמן בכספת</dt><dd>{p.lock_days} ימים</dd></div>}
            <div><dt>עמלה</dt><dd>{fmtPct(p.fee_pct)}% · משלם: {FEE_PAYER_HE[p.fee_payer]}</dd></div>
            {!(p.milestones || []).length && <div><dt>שחרור מוקדם</dt><dd>{p.early_release ? 'מותר אם כולם מאשרים' : 'לא'}</dd></div>}
          </dl>
          {(p.milestones || []).length > 0 && <ol className="join-list">{p.milestones.map((m, i) => <li key={i}><span>{m.t}</span><b className="num">{ils(m.amount)}</b></li>)}</ol>}
          {(p.conditions || []).length > 0 && <><b style={{ fontSize: 15 }}>הכסף משתחרר רק אחרי:</b><ul className="join-list">{p.conditions.map((c, i) => <li key={i}><span>{c.t}</span></li>)}</ul></>}
          <div className="err" role="alert">{err}</div>
          <div className="actions"><button className="btn vault lg" disabled={busy} onClick={join}>הצטרפות לעסקה</button></div>
          <small className="muted">אחרי ההצטרפות תוכלו לאשר את התנאים, לדחות אותם או להציע שינוי.</small>
        </div>
      )}
    </div>
  );
}
