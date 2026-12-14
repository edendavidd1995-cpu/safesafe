'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { DEAL_TYPES, LOCK_OPTIONS, FEE_PAYER_HE, vaultFees, ils, needsOnboarding } from '@/lib/util';

// Step 2 of the flow: set up a deal → get a code and a link for the other side.
export default function NewDeal() {
  const { user, profile, toast } = useApp();
  const router = useRouter();
  const [f, setF] = useState({ my_role: 'payer', deal_type: 'goods', title: '', purpose: '', amount: '', lock_days: 14, custom: '', early_release: true, fee_payer: 'split', has_third: false, third_name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const days = f.lock_days === 'custom' ? Number(f.custom) : Number(f.lock_days);
  const fees = vaultFees({ amount: f.amount, fee_payer: f.fee_payer, fee_pct: 3 });

  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!user) return router.push('/login/?next=/deal/');
    if (needsOnboarding(profile)) return router.push('/onboarding/');
    if (f.title.trim().length < 3) return setErr('כתבו על מה העסקה');
    if (!(+f.amount >= 50)) return setErr('הסכום המינימלי הוא 50 ₪');
    if (!(days >= 1 && days <= 365)) return setErr('זמן בכספת: בין יום אחד ל-365 ימים');
    setBusy(true);
    const { data, error } = await sb.rpc('vault_create', { p: { ...f, amount: +f.amount, lock_days: days } });
    setBusy(false);
    if (error) return setErr(errText(error));
    toast('העסקה נוצרה. שלחו את הקוד לצד השני', 'ok');
    router.push(`/vault/?id=${data.id}`);
  };

  const Seg = ({ k, opts }) => (
    <div className="seg" role="group">{opts.map(([v, t]) => <button type="button" key={v} aria-pressed={String(f[k]) === String(v)} onClick={() => setF({ ...f, [k]: v })}>{t}</button>)}</div>
  );

  return (
    <div className="wrap nd">
      <div className="page-head"><h1>עסקה חדשה</h1>
        <p className="muted" style={{ marginTop: 6, maxWidth: '62ch' }}>ממלאים ומקבלים קישור לצד השני. הכסף נכנס לכספת רק אחרי ששני הצדדים אישרו.</p></div>
      <div className="nd-grid">
        <form className="nd-form" onSubmit={submit} noValidate>
          <fieldset><legend>אני בעסקה</legend><Seg k="my_role" opts={[['payer', 'משלם (קונה)'], ['payee', 'מקבל כסף (מוכר)']]} /></fieldset>
          <div className="field"><label htmlFor="t">על מה העסקה?</label><input id="t" value={f.title} onChange={set('title')} placeholder="למשל: אייפון 15 פרו 256GB שחור" maxLength={120} /></div>
          <div className="field"><label htmlFor="pu">פרטים <small className="muted">(לא חובה: מה בדיוק מקבלים, מצב, מועד מסירה)</small></label><textarea id="pu" value={f.purpose} onChange={set('purpose')} rows={3} maxLength={2000} /></div>
          <div className="field"><label htmlFor="a">כמה כסף? (₪)</label><input id="a" type="number" inputMode="numeric" min="50" value={f.amount} onChange={set('amount')} className="num" /></div>
          <fieldset><legend>כמה זמן הכסף יחכה בכספת?</legend><Seg k="lock_days" opts={[[7, '7 ימים'], [14, '14 ימים'], [30, '30 ימים'], ['custom', 'אחר']]} />
            {f.lock_days === 'custom' && <input type="number" min="1" max="365" placeholder="מספר ימים (1 עד 365)" value={f.custom} onChange={set('custom')} style={{ marginTop: 8 }} aria-label="מספר ימים" />}</fieldset>
          <details className="nd-more">
            <summary>הגדרות נוספות <small>סוג עסקה, עמלה, שחרור מוקדם, צד ג׳</small></summary>
            <div className="nd-more-in">
            <fieldset><legend>סוג העסקה</legend><Seg k="deal_type" opts={Object.entries(DEAL_TYPES)} /></fieldset>
            <fieldset><legend>מי משלם את העמלה (3%)</legend><Seg k="fee_payer" opts={[['payer', 'המשלם'], ['payee', 'המקבל'], ['split', 'חצי-חצי']]} /></fieldset>
            <label className="chk"><input type="checkbox" checked={f.early_release} onChange={set('early_release')} /><span><b>מותר לשחרר לפני סוף התקופה</b> אם כל הצדדים מאשרים. בלי זה הכסף נעול עד סוף התקופה.</span></label>
            <label className="chk"><input type="checkbox" checked={f.has_third} onChange={set('has_third')} /><span><b>הוספת צד ג׳ לעסקה</b> (לא חובה). למשל עורך דין, מתווך או ערב. צד ג׳ צריך לאשר את העסקה ואת שחרור הכסף.</span></label>
            {f.has_third && <div className="field"><label htmlFor="tn">שם צד ג׳ (לתצוגה)</label><input id="tn" value={f.third_name} onChange={set('third_name')} /></div>}
            </div>
          </details>
          <div className="err" role="alert">{err}</div>
          <button className="btn vault lg block" disabled={busy}>{busy ? 'יוצר…' : 'יצירה וקבלת קישור'}</button>
          {!user && <small className="muted">צריך <Link href="/login/?next=/deal/" className="link">להתחבר</Link> ולאמת חשבון לפני יצירת עסקה.</small>}
        </form>
        <aside className="nd-sum">
          <b className="nd-sum-t">סיכום</b>
          <div><span>סכום העסקה</span><b className="num">{ils(+f.amount || 0)}</b></div>
          <div><span>עמלת SafeSafe (3%)</span><b className="num">{ils(fees.total)}</b></div>
          <div><span>מי משלם עמלה</span><b>{FEE_PAYER_HE[f.fee_payer]}</b></div>
          <hr />
          <div><span>המשלם מפקיד</span><b className="num">{ils(fees.pays)}</b></div>
          <div><span>המקבל מקבל</span><b className="num">{ils(fees.gets)}</b></div>
          <div><span>הכסף נעול</span><b>{days || '—'} ימים</b></div>
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>קבלות ומסמכים מצרפים בעמוד העסקה, אחרי שהיא נוצרת.</p>
        </aside>
      </div>
    </div>
  );
}
