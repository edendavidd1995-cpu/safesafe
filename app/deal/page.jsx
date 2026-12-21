'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { Loading } from '@/components/Bits';
import { TypeGrid, TypeIcon } from '@/components/DealType';
import { FEE_PAYER_HE, FEE_TIERS_HE, vaultFees, feePct, fmtPct, ils, needsOnboarding } from '@/lib/util';
import { TYPE_META, PICK_TYPES, DETAIL_FIELDS, TITLE_LABEL, DEFAULT_STAGES, DEFAULT_CONDITIONS, splitStages } from '@/lib/dealTypes';

export default function Page() { return <Suspense fallback={<Loading />}><NewDeal /></Suspense>; }

// Step 1: pick what the deal is about. Step 2: the details for that kind. Then the vault page sends it to the other side.
function NewDeal() {
  const type = useSearchParams().get('type');
  const router = useRouter();
  if (!type || !TYPE_META[type]) return (
    <div className="wrap nd">
      <div className="page-head"><h1>עסקה חדשה</h1><p className="muted" style={{ marginTop: 6 }}>שלב 1 מתוך 2 · על מה העסקה?</p></div>
      <TypeGrid types={PICK_TYPES} onPick={k => router.push(`/deal/?type=${k}`)} />
    </div>
  );
  return <DealForm key={type} type={type} />;
}

function DealForm({ type }) {
  const { user, profile, toast } = useApp();
  const router = useRouter();
  const meta = TYPE_META[type], staged = !!meta.staged;
  const [f, setF] = useState({
    my_role: 'payer', title: '', purpose: '', amount: '', lock_days: 14, custom: '', early_release: true, fee_payer: 'split',
    has_third: type === 'realestate', third_name: type === 'realestate' ? 'עורך הדין של העסקה' : '',
  });
  const [det, setDet] = useState({});
  const [stages, setStages] = useState((DEFAULT_STAGES[type] || []).map(([t, pct]) => ({ t, pct })));
  const [conds, setConds] = useState(DEFAULT_CONDITIONS[type] || []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const days = staged ? 365 : f.lock_days === 'custom' ? Number(f.custom) : Number(f.lock_days);
  const pct = feePct(f.amount);
  const fees = vaultFees({ amount: f.amount, fee_payer: f.fee_payer, fee_pct: pct });
  const pctSum = stages.reduce((a, s) => a + (Number(s.pct) || 0), 0);
  const split = splitStages(f.amount, stages);
  const [tl, tp] = TITLE_LABEL[type] || ['על מה העסקה?', 'למשל: אייפון 15 פרו 256GB שחור'];

  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!user) return router.push(`/login/?next=${encodeURIComponent(`/deal/?type=${type}`)}`);
    if (needsOnboarding(profile)) return router.push('/onboarding/');
    if (f.title.trim().length < 3) return setErr(type === 'realestate' ? 'כתבו את כתובת הנכס' : type === 'vehicle' ? 'כתבו את דגם הרכב' : 'כתבו על מה העסקה');
    if (!(+f.amount >= 50)) return setErr('הסכום המינימלי הוא 50 ₪');
    if (+f.amount > 50000000) return setErr('הסכום המקסימלי הוא 50 מיליון ₪');
    if (!(days >= 1 && days <= 365)) return setErr('זמן בכספת: בין יום אחד ל-365 ימים');
    if (staged) {
      if (stages.some(s => s.t.trim().length < 2)) return setErr('לכל שלב צריך שם');
      if (pctSum !== 100) return setErr(`האחוזים של השלבים צריכים להגיע ל-100% (עכשיו ${pctSum}%)`);
      if (split.some(s => s.amount < 1)) return setErr('כל שלב צריך להיות לפחות שקל אחד');
    }
    const title = type === 'vehicle' && det.year ? `${f.title.trim()} ${det.year}` : f.title.trim();
    const details = Object.fromEntries(Object.entries(det).filter(([, v]) => String(v).trim()).map(([k, v]) => [k, String(v).trim()]));
    setBusy(true);
    const { data, error } = await sb.rpc('vault_create', { p: {
      ...f, deal_type: type, title, amount: +f.amount, lock_days: days, early_release: staged ? true : f.early_release,
      details, milestones: staged ? split : [], conditions: staged ? [] : conds.filter(c => c.trim().length >= 2),
    } });
    setBusy(false);
    if (error) return setErr(errText(error));
    toast('העסקה נוצרה. שלחו את הקישור לצד השני', 'ok');
    router.push(`/vault/?id=${data.id}`);
  };

  const Seg = ({ k, opts }) => (
    <div className="seg" role="group">{opts.map(([v, t]) => <button type="button" key={v} aria-pressed={String(f[k]) === String(v)} onClick={() => setF({ ...f, [k]: v })}>{t}</button>)}</div>
  );
  const setStage = (i, k, v) => setStages(stages.map((s, j) => j === i ? { ...s, [k]: v } : s));

  return (
    <div className="wrap nd">
      <div className="page-head">
        <Link href="/deal/" className="nd-type"><i><TypeIcon type={type} size={20} /></i>{meta.he}<small>שינוי</small></Link>
        <h1>עסקה חדשה</h1>
        <p className="muted" style={{ marginTop: 6, maxWidth: '62ch' }}>שלב 2 מתוך 2 · ממלאים ומקבלים קישור לצד השני. הכסף נכנס לכספת רק אחרי ששני הצדדים אישרו.</p>
      </div>
      <div className="nd-grid">
        <form className="nd-form" onSubmit={submit} noValidate>
          <fieldset><legend>אני בעסקה</legend><Seg k="my_role" opts={type === 'b2b' ? [['payer', 'המזמין (משלם)'], ['payee', 'הספק (מקבל)']] : type === 'realestate' ? [['payer', 'קונה / שוכר (משלם)'], ['payee', 'מוכר / משכיר (מקבל)']] : [['payer', 'משלם (קונה)'], ['payee', 'מקבל כסף (מוכר)']]} /></fieldset>
          <div className="field"><label htmlFor="t">{tl}</label><input id="t" value={f.title} onChange={set('title')} placeholder={tp} maxLength={110} /></div>

          {DETAIL_FIELDS[type] && <div className="nd-det">{DETAIL_FIELDS[type].map(([k, label, kind, opt]) => (
            <div className="field" key={k}><label htmlFor={`d-${k}`}>{label}</label>
              {kind === 'select'
                ? <select id={`d-${k}`} value={det[k] || ''} onChange={e => setDet({ ...det, [k]: e.target.value })}><option value="">בחירה…</option>{opt.map(o => <option key={o}>{o}</option>)}</select>
                : <input id={`d-${k}`} value={det[k] || ''} onChange={e => setDet({ ...det, [k]: e.target.value })} placeholder={opt || ''} inputMode={kind === 'num' ? 'numeric' : undefined} dir={k === 'plate' || k.endsWith('_id') ? 'ltr' : undefined} maxLength={80} />}
            </div>))}
          </div>}

          <div className="field"><label htmlFor="a">{type === 'b2b' ? 'סכום החוזה (₪, כולל מע"מ)' : type === 'realestate' ? 'מחיר העסקה (₪)' : 'כמה כסף? (₪)'}</label><input id="a" type="number" inputMode="numeric" min="50" value={f.amount} onChange={set('amount')} className="num" /></div>

          {staged ? (
            <fieldset className="nd-stages"><legend>{type === 'b2b' ? 'אבני דרך לתשלום' : 'תשלום בשלבים'}</legend>
              <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>כל שלב מופקד לכספת בנפרד, ומשתחרר כשהמשלם מאשר{f.has_third ? ' יחד עם צד ג׳' : ''}.</p>
              {stages.map((s, i) => (
                <div className="nd-stage" key={i}>
                  <b>{i + 1}</b>
                  <input value={s.t} onChange={e => setStage(i, 't', e.target.value)} aria-label={`שם שלב ${i + 1}`} maxLength={80} />
                  <span className="nd-pct"><input type="number" inputMode="numeric" min="1" max="100" value={s.pct} onChange={e => setStage(i, 'pct', e.target.value)} aria-label={`אחוז שלב ${i + 1}`} />%</span>
                  <span className="num nd-amt">{ils(split[i]?.amount || 0)}</span>
                  {stages.length > 1 && <button type="button" className="link danger" onClick={() => setStages(stages.filter((_, j) => j !== i))} aria-label={`מחיקת שלב ${i + 1}`}>✕</button>}
                </div>
              ))}
              <div className="nd-stage-foot">
                {stages.length < 12 && <button type="button" className="link" onClick={() => setStages([...stages, { t: `שלב ${stages.length + 1}`, pct: Math.max(0, 100 - pctSum) }])}>+ הוספת שלב</button>}
                <span className={pctSum === 100 ? 'ok' : 'bad'}>סה״כ {pctSum}%</span>
              </div>
            </fieldset>
          ) : (
            <fieldset><legend>כמה זמן הכסף יחכה בכספת?</legend><Seg k="lock_days" opts={[[7, '7 ימים'], [14, '14 ימים'], [30, '30 ימים'], ['custom', 'אחר']]} />
              {f.lock_days === 'custom' && <input type="number" min="1" max="365" placeholder="מספר ימים (1 עד 365)" value={f.custom} onChange={set('custom')} style={{ marginTop: 8 }} aria-label="מספר ימים" />}</fieldset>
          )}

          {!staged && (conds.length > 0 || type === 'vehicle') && <Conditions conds={conds} setConds={setConds} />}

          <details className="nd-more">
            <summary>הגדרות נוספות <small>{staged ? 'פרטים, עמלה, צד ג׳' : 'פרטים, עמלה, תנאים, שחרור מוקדם, צד ג׳'}</small></summary>
            <div className="nd-more-in">
              <div className="field"><label htmlFor="pu">פרטים <small className="muted">(לא חובה)</small></label><textarea id="pu" value={f.purpose} onChange={set('purpose')} rows={3} maxLength={2000} placeholder={type === 'realestate' ? 'למשל: מועד מסירה, מה כלול בעסקה' : 'מה בדיוק מקבלים, מצב, מועד מסירה'} /></div>
              <fieldset><legend>מי משלם את העמלה</legend><Seg k="fee_payer" opts={[['payer', 'המשלם'], ['payee', 'המקבל'], ['split', 'חצי-חצי']]} /></fieldset>
              {!staged && conds.length === 0 && type !== 'vehicle' && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setConds([''])}>+ הוספת תנאי לשחרור הכסף</button>}
              {!staged && <label className="chk"><input type="checkbox" checked={f.early_release} onChange={set('early_release')} /><span><b>מותר לשחרר לפני סוף התקופה</b> אם כל הצדדים מאשרים. בלי זה הכסף נעול עד סוף התקופה.</span></label>}
              <label className="chk"><input type="checkbox" checked={f.has_third} onChange={set('has_third')} /><span><b>הוספת צד ג׳ לעסקה</b> (לא חובה). למשל עורך דין, מתווך או רואה חשבון. צד ג׳ צריך לאשר את העסקה ואת שחרור הכסף.</span></label>
              {f.has_third && <div className="field"><label htmlFor="tn">שם צד ג׳ (לתצוגה)</label><input id="tn" value={f.third_name} onChange={set('third_name')} /></div>}
            </div>
          </details>
          <div className="err" role="alert">{err}</div>
          <button className="btn vault lg block" disabled={busy}>{busy ? 'יוצר…' : 'יצירה וקבלת קישור'}</button>
          {!user && <small className="muted">צריך <Link href={`/login/?next=${encodeURIComponent(`/deal/?type=${type}`)}`} className="link">להתחבר</Link> ולאמת חשבון לפני יצירת עסקה.</small>}
        </form>
        <aside className="nd-sum">
          <b className="nd-sum-t">סיכום</b>
          <div><span>סוג העסקה</span><b>{meta.he}</b></div>
          <div><span>סכום העסקה</span><b className="num">{ils(+f.amount || 0)}</b></div>
          <div><span>עמלת SafeSafe ({fmtPct(pct)}%)</span><b className="num">{ils(fees.total)}</b></div>
          <div><span>מי משלם עמלה</span><b>{FEE_PAYER_HE[f.fee_payer]}</b></div>
          <hr />
          <div><span>המשלם מפקיד</span><b className="num">{ils(fees.pays)}</b></div>
          <div><span>המקבל מקבל</span><b className="num">{ils(fees.gets)}</b></div>
          {staged ? <div><span>תשלום</span><b>{stages.length} שלבים</b></div> : <div><span>הכסף נעול</span><b>{days || '—'} ימים</b></div>}
          <p className="muted nd-tiers">העמלה מחושבת במדרגות: {FEE_TIERS_HE}.</p>
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>{type === 'realestate' ? 'חוזה המכר, קבלות ומסמכים מצרפים בעמוד העסקה, אחרי שהיא נוצרת.' : 'קבלות ומסמכים מצרפים בעמוד העסקה, אחרי שהיא נוצרת.'}</p>
        </aside>
      </div>
    </div>
  );
}

function Conditions({ conds, setConds }) {
  return (
    <fieldset className="nd-conds"><legend>הכסף משתחרר רק אחרי:</legend>
      {conds.map((c, i) => (
        <div className="nd-cond" key={i}>
          <span aria-hidden="true">○</span>
          <input value={c} onChange={e => setConds(conds.map((x, j) => j === i ? e.target.value : x))} placeholder="למשל: העברת בעלות" aria-label={`תנאי ${i + 1}`} maxLength={100} />
          <button type="button" className="link danger" onClick={() => setConds(conds.filter((_, j) => j !== i))} aria-label={`מחיקת תנאי ${i + 1}`}>✕</button>
        </div>
      ))}
      {conds.length < 10 && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setConds([...conds, ''])}>+ הוספת תנאי</button>}
      <small className="muted">שני הצדדים מסמנים כל תנאי כשהוא מתקיים. אי אפשר לשחרר את הכסף לפני שכולם מסומנים.</small>
    </fieldset>
  );
}
