'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { Loading, Empty } from '@/components/Bits';
import { CatIcon, ItemPhoto } from '@/components/Market';
import { MCATS, CONDITION_HE, DELIVERY_HE, ITEM_STATUS, saving, fieldValue, photoUrl } from '@/lib/market';
import { ils, initials, memberSince, vaultFees, feePct, fmtPct, needsOnboarding } from '@/lib/util';

export default function Page() { return <Suspense fallback={<Loading />}><Item /></Suspense>; }

function Item() {
  const id = useSearchParams().get('id');
  const router = useRouter();
  const { user, profile, toast } = useApp();
  const [it, setIt] = useState(undefined);
  const [img, setImg] = useState(0);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return setIt(null);
    sb.from('items').select('*, seller:profiles!items_seller_id_fkey(id,display_name,avatar_url,id_status,phone_verified,rating_avg,rating_count,sales_count,created_at)')
      .eq('id', id).maybeSingle().then(({ data }) => setIt(data || null));
  }, [id, user]);

  if (it === undefined) return <Loading />;
  if (!it) return <div className="wrap" style={{ paddingTop: 40 }}><Empty>המודעה לא נמצאה או שהורדה. <Link href="/market/" className="link">לכל המודעות</Link></Empty></div>;

  const c = MCATS[it.category] || MCATS.other;
  const mine = user && it.seller_id === user.id;
  const off = saving(it);
  const fees = vaultFees({ amount: it.price, fee_payer: 'split', fee_pct: feePct(it.price) });
  const s = it.seller || {};
  const facts = c.fields.map(f => [f[1], fieldValue(f, it.details?.[f[0]])]).filter(([, v]) => v);
  if (it.condition) facts.unshift(['מצב', CONDITION_HE[it.condition]]);
  const st = ITEM_STATUS[it.status];

  const buy = async () => {
    if (!user) return router.push(`/login/?next=${encodeURIComponent(`/market/item/?id=${it.id}`)}`);
    if (needsOnboarding(profile)) { toast('לפני קנייה צריך לאמת טלפון ותעודת זהות'); return router.push('/onboarding/'); }
    setBusy(true);
    const { data, error } = await sb.rpc('item_buy', { p_item: it.id, p_lock_days: Number(days) });
    setBusy(false);
    if (error) return toast(errText(error), 'bad');
    toast('נפתחה עסקה בכספת. המוכר קיבל הודעה לאשר', 'ok');
    router.push(`/vault/?id=${data}`);
  };
  const remove = async () => {
    if (!confirm('להוריד את המודעה מהאתר?')) return;
    const { error } = await sb.rpc('item_remove', { p_item: it.id });
    if (error) return toast(errText(error), 'bad');
    toast('המודעה הורדה', 'ok'); router.push('/me/?tab=items');
  };

  return (
    <div className="wrap mk-item">
      <nav className="crumbs" aria-label="מיקום"><Link href="/market/">קנייה ומכירה</Link><span>/</span><Link href={`/market/?cat=${it.category}`}>{c.he}</Link></nav>

      {mine && <div className={`note ${st?.[1] === 'bad' ? 'bad' : st?.[1] === 'ok' ? 'ok' : 'warn'}`} style={{ marginBottom: 16 }}>
        <b>המודעה שלך · {st?.[0]}.</b>{' '}
        {it.status === 'pending' && 'הצוות בודק את המודעה והמסמכים. נעדכן אותך ברגע שהיא באוויר.'}
        {it.status === 'rejected' && <>הצוות ביקש תיקון: {it.reject_reason || '—'}</>}
        {it.status === 'reserved' && 'קונה הפקיד את הכסף בכספת. תמסרו את הפריט לפי מה שסוכם.'}
        {it.status === 'active' && 'המודעה גלויה לכולם.'}
      </div>}

      <div className="mk-item-grid">
        <div className="mk-gallery">
          <div className="mk-main"><ItemPhoto item={it} idx={img} />{off > 0 && <span className="mk-off">{off}% פחות ממה ששולם</span>}</div>
          {it.photos.length > 1 && <div className="mk-thumbs">{it.photos.map((p, i) => <button key={p} aria-pressed={i === img} onClick={() => setImg(i)} aria-label={`תמונה ${i + 1}`}><img src={photoUrl(p)} alt="" /></button>)}</div>}
        </div>

        <aside className="mk-buy">
          <span className="mk-cat"><CatIcon cat={it.category} size={15} /> {c.he}{it.city ? ` · ${it.city}` : ''}</span>
          <h1>{it.title}</h1>
          <div className="mk-price big"><b className="num">{ils(it.price)}</b>{it.original_price > it.price && <s className="num">{ils(it.original_price)}</s>}</div>
          <div className="mk-badges">
            {it.proof_ok && <span className="mk-b ok">✓ המסמכים נבדקו על ידי הצוות</span>}
            {s.id_status === 'verified' && <span className="mk-b ok">✓ מוכר מאומת בתעודת זהות</span>}
            {s.phone_verified && <span className="mk-b">טלפון מאומת</span>}
          </div>

          {it.status === 'active' && !mine && <div className="mk-buybox">
            <div className="field"><label htmlFor="ld">כמה זמן הכסף יחכה בכספת</label>
              <select id="ld" value={days} onChange={e => setDays(e.target.value)}>{[3, 7, 14, 30, 60, 90].map(d => <option key={d} value={d}>{d} ימים</option>)}</select>
              <small className="hint">{it.category === 'vacation' || it.category === 'tickets' ? 'כדאי לבחור תקופה שנגמרת אחרי מועד החופשה או האירוע.' : 'מספיק זמן לקבל את הפריט ולבדוק אותו.'}</small></div>
            <div className="mk-sum"><span>מחיר</span><b className="num">{ils(it.price)}</b></div>
            <div className="mk-sum"><span>חצי עמלה ({fmtPct(feePct(it.price) / 2)}%)</span><b className="num">{ils(fees.payer)}</b></div>
            <div className="mk-sum tot"><span>תפקידו בכספת</span><b className="num">{ils(fees.pays)}</b></div>
            <button className="btn vault lg block mk-buybtn" onClick={buy} disabled={busy}>{busy ? 'פותח עסקה…' : 'קנייה בכספת'}</button><div className="mk-buypad" aria-hidden="true" />
            <small className="muted">הכסף לא מגיע למוכר. הוא נעול בכספת ומשתחרר רק כשאתם מאשרים שקיבלתם.</small>
          </div>}
          {it.status === 'reserved' && !mine && <div className="note">מישהו כבר הפקיד כסף בכספת על הפריט הזה.</div>}
          {it.status === 'sold' && <div className="note">הפריט נמכר.</div>}
          {mine && it.status !== 'sold' && it.status !== 'reserved' && <div className="actions"><Link href={`/market/sell/?id=${it.id}`} className="btn vault">עריכת המודעה</Link>{it.status !== 'removed' && <button className="btn ghost" onClick={remove}>הורדה</button>}</div>}

          <div className="mk-seller">
            <span className="avatar lg">{s.avatar_url ? <img src={s.avatar_url} alt="" /> : initials(s.display_name)}</span>
            <div><b>{s.display_name || 'מוכר'}</b><small>{s.created_at ? memberSince(s.created_at) : ''}{s.rating_count ? ` · ★ ${Number(s.rating_avg).toFixed(1)} (${s.rating_count})` : ''}{s.sales_count ? ` · ${s.sales_count} מכירות` : ''}</small></div>
          </div>
        </aside>
      </div>

      <div className="mk-info">
        <section className="vd-card"><h2>תיאור</h2><p style={{ whiteSpace: 'pre-line' }}>{it.description}</p></section>
        {facts.length > 0 && <section className="vd-card"><h2>פרטים</h2><dl className="vd-terms">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
        <section className="vd-card"><h2>מסירה</h2><div className="mk-badges">{it.delivery.map(d => <span key={d} className="mk-b">{DELIVERY_HE[d]}</span>)}</div>
          {it.delivery.includes('transfer') && <p className="muted" style={{ fontSize: 14 }}>המוכר מעביר את ההזמנה או הכרטיס לשם שלכם. הכסף נשאר בכספת עד שאתם מאשרים שזה רשום עליכם.</p>}</section>
        <section className="vd-card"><h2>מסמכים שהמוכר צירף</h2>
          {it.proofs.length ? <div className="mk-badges">{it.proofs.map(p => <span key={p} className={`mk-b ${it.proof_ok ? 'ok' : ''}`}>{it.proof_ok ? '✓ ' : ''}{p}</span>)}</div> : <p className="muted">לא צורפו מסמכים.</p>}
          <p className="muted" style={{ fontSize: 14 }}>המסמכים עצמם לא מוצגים לקונים, כדי לשמור על פרטיות המוכר. הצוות של SafeSafe עובר עליהם לפני שהמודעה עולה.</p></section>
        <section className="vd-card mk-safe"><h2>איך קונים בלי לפחד</h2>
          <ul className="lp-checks"><li>משלמים רק דרך הכפתור "קנייה בכספת"</li><li>לא מעבירים כסף בביט או בהעברה ישירה למוכר</li><li>מאשרים שחרור רק אחרי שקיבלתם ובדקתם</li><li>משהו לא כמו בתיאור? פותחים מחלוקת והכסף נשאר נעול</li></ul></section>
      </div>
    </div>
  );
}
