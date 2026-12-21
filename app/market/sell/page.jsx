'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText, uploadDoc, uploadPhoto } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { Loading } from '@/components/Bits';
import { CatIcon } from '@/components/Market';
import { MCATS, CONDITION_HE, DELIVERY_HE, photoUrl } from '@/lib/market';
import { ils, vaultFees, feePct, fmtPct, needsOnboarding } from '@/lib/util';

const TIPS = {
  vacation: 'כתבו מה בדיוק כלול: חדר, ארוחות, טיסות, העברות. למה אתם מוכרים, ואיך מתבצע שינוי השם מול המלון או הסוכן.',
  tickets: 'כתבו איך הכרטיס מועבר (העברה באפליקציה, PDF), ואם יש הגבלות של המפיק.',
  phones: 'כתבו מצב מסך וגוף, מה מגיע בקופסה, ואם המכשיר פתוח לכל הרשתות.',
  vehicles: 'כתבו היסטוריה, תאונות, טיפולים אחרונים ומה צריך לתקן.',
};

export default function Page() { return <Suspense fallback={<Loading />}><Sell /></Suspense>; }

function Sell() {
  const editId = useSearchParams().get('id');
  const router = useRouter();
  const { user, profile, toast } = useApp();
  const [f, setF] = useState({ category: '', title: '', description: '', condition: '', price: '', original_price: '', city: '', delivery: [], details: {} });
  const [photos, setPhotos] = useState([]);
  const [proofs, setProofs] = useState([]); // {id, label, file_name}
  const [proofLabel, setProofLabel] = useState('');
  const [decl, setDecl] = useState({ own: false, true_: false, solo: false });
  const [busy, setBusy] = useState(''); const [err, setErr] = useState('');
  const [loaded, setLoaded] = useState(!editId);
  const photoIn = useRef(null), proofIn = useRef(null);
  const c = MCATS[f.category];

  useEffect(() => { if (user === null) router.replace(`/login/?next=${encodeURIComponent('/market/sell/' + (editId ? `?id=${editId}` : ''))}`); }, [user, router, editId]);
  useEffect(() => {
    if (!editId || !user) return;
    Promise.all([sb.from('items').select('*').eq('id', editId).maybeSingle(), sb.from('documents').select('id,label,file_name').eq('item_id', editId)]).then(([{ data: it }, { data: docs }]) => {
      if (it && it.seller_id === user.id) {
        setF({ category: it.category, title: it.title, description: it.description, condition: it.condition || '', price: String(it.price), original_price: it.original_price ? String(it.original_price) : '', city: it.city || '', delivery: it.delivery, details: it.details || {} });
        setPhotos(it.photos); setProofs(docs || []); setDecl({ own: true, true_: true, solo: true });
      }
      setLoaded(true);
    });
  }, [editId, user]);

  if (!user || !profile || !loaded) return <Loading />;
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const setD = k => e => setF({ ...f, details: { ...f.details, [k]: e.target.value } });
  const pickCat = k => { const cc = MCATS[k]; setF({ ...f, category: k, delivery: f.delivery.length ? f.delivery : cc.delivery, condition: cc.condition ? f.condition : '' }); setProofLabel(cc.proofs[0]); };
  const toggleDel = d => setF({ ...f, delivery: f.delivery.includes(d) ? f.delivery.filter(x => x !== d) : [...f.delivery, d] });

  const addPhotos = async files => {
    setErr('');
    const list = [...files].slice(0, 10 - photos.length);
    for (const file of list) {
      setBusy('מעלה תמונה…');
      try { const p = await uploadPhoto(file); setPhotos(ps => [...ps, p]); } catch (e) { setErr(errText(e)); }
    }
    setBusy('');
  };
  const addProof = async file => {
    if (!file) return; setErr(''); setBusy('מעלה מסמך…');
    try { const d = await uploadDoc(file, { kind: 'proof', label: proofLabel || 'מסמך' }); setProofs(ps => [...ps, { id: d.id, label: d.label || proofLabel, file_name: d.file_name }]); toast('המסמך הועלה', 'ok'); }
    catch (e) { setErr(errText(e)); }
    setBusy('');
  };

  const fees = vaultFees({ amount: f.price, fee_payer: 'split', fee_pct: feePct(f.price) });
  const submit = async e => {
    e.preventDefault(); setErr('');
    if (needsOnboarding(profile)) return setErr('צריך להשלים אימות טלפון ותעודת זהות לפני פרסום');
    if (!c) return setErr('בחרו מה אתם מוכרים');
    if (f.title.trim().length < 3) return setErr('כתבו כותרת למודעה');
    if (f.description.trim().length < 20) return setErr('התיאור קצר מדי. כתבו לפחות כמה משפטים');
    if (c.condition && !f.condition) return setErr('בחרו את מצב הפריט');
    if (!photos.length) return setErr('צריך לפחות תמונה אחת');
    if (c.needProof && !proofs.length) return setErr('בחופשות וכרטיסים חובה לצרף אישור הזמנה או קבלה');
    if (!(+f.price >= 10)) return setErr('כתבו מחיר (לפחות 10 ₪)');
    if (c.needOriginal && !(+f.original_price > 0)) return setErr('כתבו כמה שילמתם במקור');
    if (c.maxOriginal && +f.price > +f.original_price) return setErr('אסור למכור כרטיס ביותר ממה ששילמתם');
    if (!f.delivery.length) return setErr('בחרו איך הפריט נמסר');
    if (f.delivery.includes('pickup') && !f.city.trim()) return setErr('כתבו עיר לאיסוף');
    if (!decl.own || !decl.true_ || !decl.solo) return setErr('צריך לאשר את שלוש ההצהרות');
    setBusy('שולח לבדיקה…');
    const details = Object.fromEntries(Object.entries(f.details).filter(([k, v]) => v !== '' && c.fields.some(x => x[0] === k)));
    const { data, error } = await sb.rpc('item_save', { p: { ...f, id: editId || undefined, details, photos, proof_ids: proofs.map(p => p.id), price: +f.price, original_price: f.original_price ? +f.original_price : '' } });
    setBusy('');
    if (error) return setErr(errText(error));
    toast('המודעה נשלחה לבדיקה. נעדכן אותך כשהיא באוויר', 'ok');
    router.push(`/market/item/?id=${data}`);
  };

  return (
    <div className="wrap mk-sell">
      <div className="page-head"><span className="kicker">קנייה ומכירה בכספת</span><h1>{editId ? 'עריכת מודעה' : 'מה אתם מוכרים?'}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '64ch' }}>ככל שהמודעה מפורטת יותר, עם תמונות ומסמכים, היא נמכרת מהר יותר. הצוות בודק כל מודעה לפני שהיא עולה. הקונה משלם לכספת, והכסף עובר אליכם כשהוא מאשר שקיבל.</p></div>
      {needsOnboarding(profile) && <div className="banner" style={{ marginBottom: 16 }}><span><b>לפני פרסום צריך לאמת את החשבון.</b> טלפון, תעודת זהות וסלפי. לוקח שתי דקות.</span><Link href="/onboarding/" className="btn vault sm">לאימות</Link></div>}

      <form className="mk-form" onSubmit={submit} noValidate>
        <section><h2><i>1</i>קטגוריה</h2>
          <div className="mk-pick">{Object.entries(MCATS).map(([k, cc]) => <button type="button" key={k} aria-pressed={f.category === k} onClick={() => pickCat(k)} style={{ '--h': cc.h }}><span><CatIcon cat={k} size={24} /></span>{cc.he}</button>)}</div>
        </section>

        {c && <>
          <section><h2><i>2</i>פרטי {c.one}</h2>
            <div className="field"><label htmlFor="t">כותרת</label><input id="t" value={f.title} onChange={set('title')} maxLength={100} placeholder={f.category === 'vacation' ? 'למשל: 4 לילות באילת, מלון ים סוף, אוגוסט' : f.category === 'tickets' ? 'למשל: 2 כרטיסים לעומר אדם, היכל מנורה' : 'למשל: אייפון 15 פרו 256GB שחור'} /></div>
            <div className="row2">{c.fields.map(([k, label, type, opts, ph]) => <div className="field" key={k}><label htmlFor={`d-${k}`}>{label}</label>
              {type === 'select' ? <select id={`d-${k}`} value={f.details[k] || ''} onChange={setD(k)}><option value="">בחרו…</option>{opts.map(o => <option key={o}>{o}</option>)}</select>
                : <input id={`d-${k}`} type={type} inputMode={type === 'number' ? 'numeric' : undefined} value={f.details[k] || ''} onChange={setD(k)} placeholder={ph || ''} />}</div>)}</div>
            {c.condition && <fieldset><legend>מצב</legend><div className="seg">{Object.entries(CONDITION_HE).map(([k, t]) => <button type="button" key={k} aria-pressed={f.condition === k} onClick={() => setF({ ...f, condition: k })}>{t}</button>)}</div></fieldset>}
            <div className="field"><label htmlFor="ds">תיאור מלא</label><textarea id="ds" rows={6} value={f.description} onChange={set('description')} maxLength={4000} placeholder={TIPS[f.category] || 'מה בדיוק מוכרים, באיזה מצב, למה מוכרים, ומה מגיע איתו.'} /><small className="hint">{f.description.trim().length}/4000 · לפחות 20 תווים</small></div>
          </section>

          <section><h2><i>3</i>תמונות <small>{photos.length}/10</small></h2>
            <p className="muted">תמונות אמיתיות שלכם, באור טוב, מכמה זוויות. {f.category === 'vacation' ? 'אפשר גם צילום מסך של ההזמנה (בלי פרטים אישיים) ותמונות של המלון.' : 'צלמו גם פגמים, אם יש.'} התמונה הראשונה היא התמונה הראשית.</p>
            <div className="mk-photos">
              {photos.map((p, i) => <div key={p} className="mk-ph-item"><img src={photoUrl(p)} alt="" />{i === 0 ? <span className="mk-cover">ראשית</span> : <button type="button" className="mk-mk" onClick={() => setPhotos([p, ...photos.filter(x => x !== p)])}>לראשית</button>}<button type="button" className="mk-x" aria-label="הסרת תמונה" onClick={() => setPhotos(photos.filter(x => x !== p))}>✕</button></div>)}
              {photos.length < 10 && <button type="button" className="mk-add" onClick={() => photoIn.current?.click()}><span>+</span>הוספת תמונות</button>}
            </div>
            <input ref={photoIn} type="file" accept="image/*" multiple hidden onChange={e => { addPhotos(e.target.files); e.target.value = ''; }} />
          </section>

          <section><h2><i>4</i>מסמכים והוכחות {c.needProof ? <small className="req">חובה</small> : <small>מומלץ</small>}</h2>
            <p className="muted">המסמכים לא מוצגים לקונים. הצוות בודק אותם, ובמודעה מופיע סימון "מסמכים נבדקו". זה הדבר שהכי מעלה אמון אצל קונים.</p>
            <ul className="mk-proof-list">{c.proofs.map(l => { const has = proofs.filter(p => p.label === l); return <li key={l} className={has.length ? 'y' : ''}><i>{has.length ? '✓' : '·'}</i><span>{l}{has.length ? <small>{has.map(h => h.file_name).join(', ')}</small> : null}</span>
              <button type="button" className="btn sm ghost" onClick={() => { setProofLabel(l); setTimeout(() => proofIn.current?.click(), 0); }}>{has.length ? 'עוד קובץ' : 'העלאה'}</button></li>; })}
              {proofs.filter(p => !c.proofs.includes(p.label)).map(p => <li key={p.id} className="y"><i>✓</i><span>{p.label}<small>{p.file_name}</small></span></li>)}
              <li><i>+</i><span>מסמך אחר</span><button type="button" className="btn sm ghost" onClick={() => { setProofLabel('מסמך נוסף'); setTimeout(() => proofIn.current?.click(), 0); }}>העלאה</button></li>
            </ul>
            <input ref={proofIn} type="file" accept="image/*,application/pdf" hidden onChange={e => { addProof(e.target.files[0]); e.target.value = ''; }} />
          </section>

          <section><h2><i>5</i>מחיר ומסירה</h2>
            <div className="row2">
              <div className="field"><label htmlFor="pr">מחיר מבוקש (₪)</label><input id="pr" type="number" inputMode="numeric" min="10" className="num" value={f.price} onChange={set('price')} /></div>
              <div className="field"><label htmlFor="op">כמה שילמתם במקור (₪){c.needOriginal ? '' : ' · לא חובה'}</label><input id="op" type="number" inputMode="numeric" className="num" value={f.original_price} onChange={set('original_price')} />{c.maxOriginal && <small className="hint">בכרטיסים אסור למכור ביותר ממה ששילמתם.</small>}</div>
            </div>
            <fieldset><legend>איך הפריט נמסר</legend><div className="seg">{Object.entries(DELIVERY_HE).map(([k, t]) => <button type="button" key={k} aria-pressed={f.delivery.includes(k)} onClick={() => toggleDel(k)}>{t}</button>)}</div></fieldset>
            <div className="field"><label htmlFor="ct">עיר{f.delivery.includes('pickup') ? '' : ' · לא חובה'}</label><input id="ct" value={f.city} onChange={set('city')} maxLength={60} /></div>
            {+f.price >= 10 && <div className="mk-net"><span>מחיר <b className="num">{ils(+f.price)}</b></span><span>חצי עמלה ({fmtPct(feePct(f.price) / 2)}%) <b className="num">−{ils(fees.payee)}</b></span><span>תקבלו <b className="num">{ils(fees.gets)}</b></span></div>}
          </section>

          <section><h2><i>6</i>הצהרות</h2>
            <label className="chk"><input type="checkbox" checked={decl.own} onChange={e => setDecl({ ...decl, own: e.target.checked })} /><span>הפריט שלי, נרכש כחוק, ומותר לי למכור או להעביר אותו.</span></label>
            <label className="chk"><input type="checkbox" checked={decl.true_} onChange={e => setDecl({ ...decl, true_: e.target.checked })} /><span>כל הפרטים, התמונות והמסמכים נכונים ושייכים לפריט הזה.</span></label>
            <label className="chk"><input type="checkbox" checked={decl.solo} onChange={e => setDecl({ ...decl, solo: e.target.checked })} /><span>אם אמכור את הפריט במקום אחר, אוריד את המודעה. אני לא אבקש מהקונה לשלם מחוץ לכספת.</span></label>
          </section>

          <div className="err" role="alert">{err}</div>
          <button className="btn vault lg block" disabled={!!busy}>{busy || (editId ? 'שמירה ושליחה לבדיקה' : 'שליחת המודעה לבדיקה')}</button>
          <small className="muted">אחרי השליחה הצוות בודק את המודעה, ונעדכן אותך בהתראה כשהיא באוויר.</small>
        </>}
        {!c && busy && <p className="muted">{busy}</p>}
      </form>
    </div>
  );
}
