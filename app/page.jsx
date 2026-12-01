'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { CATS, CAT_KEYS, ils, num, feeSplit, SELLER_COLS, dShort } from '@/lib/util';

import { useApp } from '@/components/App';
import { Ticket, Guilloche, Loading, AppIcon, CAT_HUE, DEAL_CATS, DealIcon, Mark } from '@/components/Bits';

export default function Home() {
  const { stats, settings } = useApp();
  const router = useRouter();
  const [items, setItems] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [q, setQ] = useState('');
  const [calc, setCalc] = useState(2400);
  const [sel, setSel] = useState('hotel');
  const fs = feeSplit(calc, settings || undefined);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    sb.from('listings').select(`*, ${SELLER_COLS}`).eq('status', 'active').gte('starts_on', today).order('starts_on')
      .then(({ data }) => setItems(data || []));
    sb.from('reviews').select('stars, body, created_at, author:profiles!reviews_author_id_fkey(display_name), order:orders(listing:listings(title, city))')
      .not('body', 'is', null).order('created_at', { ascending: false }).limit(3)
      .then(({ data }) => setReviews(data || []));
  }, []);

  const counts = Object.fromEntries(CAT_KEYS.map(k => [k, (items || []).filter(l => l.category === k).length]));
  const go = e => { e.preventDefault(); const p = new URLSearchParams(); if (q.trim()) p.set('q', q.trim()); router.push('/search/?' + p.toString()); };

  return (
    <>
      <section className="hero h3">
        <div className="wrap h3-grid">
          <div>
            <span className="h3-kick">כמו אפליקציית תשלומים, רק עם כספת</span>
            <h1>שולחים כסף.<br />הוא <em>מחכה בכספת</em><br />עד שמקבלים.</h1>
            <p className="hero-sub">הקונה משלם ל-SafeSafe, והכסף עובר למוכר רק כשהקונה מאשר שקיבל. יד שנייה, רכב, בעל מקצוע או הזמנה למלון, באותה אפליקציה.</p>
            <div className="h3-cta">
              <Link href="/deal/" className="btn lg vault">פתיחת עסקה בטוחה</Link>
              <Link href="#now" className="btn lg ghost">לוח הזמנות וכרטיסים</Link>
            </div>
            <div className="h3-chips">
              {DEAL_CATS.map(c => (
                <Link key={c.k} href={c.live ? '#now' : '/deal/'} className="h3-chip">
                  <DealIcon icon={c.icon} h={c.h} size={28} />{c.he}{!c.live && <small>בקרוב</small>}
                </Link>
              ))}
            </div>
          </div>
          <PhoneDemo />
        </div>
      </section>

      <section className="section wrap" aria-labelledby="now">
        <div className="section-head"><div><span className="kicker">קטגוריה פעילה · מתעדכן בזמן אמת</span><h2 id="now">לוח הזמנות וכרטיסים</h2><p className="muted" style={{ marginTop: 8, maxWidth: '56ch' }}>הזמנות מלון, חופשות וכרטיסים שמישהו כבר לא יכול לנצל. הכסף יוצא למוכר רק אחרי שעשיתם צ׳ק-אין או נכנסתם לאירוע.</p></div><Link href="/search/" className="btn ghost sm">כל הפריטים</Link></div>
        <form className="search" onSubmit={go} role="search" style={{ marginTop: 0, marginBottom: 20, maxWidth: 640 }}>
          <input type="search" placeholder="עיר, מלון, הופעה, קבוצה…" value={q} onChange={e => setQ(e.target.value)} aria-label="חיפוש בלוח" />
          <button className="btn signal" type="submit">חיפוש</button>
        </form>
        {items === null ? <Loading /> : (
          <div className="acc">
            {CAT_KEYS.map(k => {
              const list = items.filter(l => l.category === k).sort((a, b) => (b.promoted ? 1 : 0) - (a.promoted ? 1 : 0));
              const min = list.length ? Math.min(...list.map(l => l.price)) : null;
              const on = sel === k;
              return (
                <div key={k} className={`acc-row ${on ? 'on' : ''} ${!list.length ? 'none' : ''}`} style={{ '--h': CAT_HUE[k] }}>
                  <button className="acc-head" aria-expanded={on} aria-controls={`acc-${k}`} onClick={() => setSel(on ? null : k)}>
                    <AppIcon cat={k} size={44} />
                    <b className="acc-nm">{CATS[k].he}</b>
                    <span className="acc-meta">{list.length ? <>{list.length} פריטים · מ-<b className="num">{ils(min)}</b></> : CATS[k].soon ? 'בקרוב' : 'אין כרגע'}</span>
                    <svg className="acc-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                  </button>
                  <div className="acc-body" id={`acc-${k}`} role="region"><div><div className="acc-inner">
                    {list.length ? <>
                      <div className="tickets">{list.slice(0, 3).map(l => <Ticket key={l.id} l={l} seller={l.seller} />)}</div>
                      <div className="acc-more"><Link href={`/search/?cat=${k}`} className="btn ghost sm">{list.length > 3 ? `לכל ${list.length} הפריטים ב${CATS[k].he}` : `לעמוד ה${CATS[k].he}`} ←</Link></div>
                    </> : <div className="empty">{CATS[k].soon ? 'טיסות מתווספות בשלב הבא. כבר עכשיו אפשר לפרסם כרטיס טיסה שניתן להעברה.' : 'אין כרגע פריטים בקטגוריה הזו.'} <Link href="/sell/">יש לך משהו למכור?</Link></div>}
                  </div></div></div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="section wrap" aria-labelledby="pledges">
        <div className="section-head"><div><span className="kicker">ההתחייבויות שלנו</span><h2 id="pledges">לא צריך לסמוך על המוכר.<br />צריך לסמוך על השיטה.</h2></div><Link href="/trust/" className="btn ghost sm">איך זה עובד בפירוט</Link></div>
        <div className="pledges">
          {[
            ['הכסף לא זז לפני שקיבלתם', 'התשלום מוחזק בנאמנות אצל ספק סליקה מורשה. המוכר מקבל אותו רק אחרי שאישרתם שקיבלתם את מה ששילמתם עליו.'],
            ['כל מוכר הוא אדם מזוהה', 'תעודה מזהה, טלפון מאומת וחשבון בנק על אותו שם. בלי זה אי אפשר לפרסם או לקבל כסף.'],
            ['כל מסמך נבדק ומושווה', 'הצוות בודק את אישור ההזמנה, והמערכת משווה כל קובץ לכל מה שהועלה אי פעם, כדי לתפוס כפילויות.'],
            ['עסקה אחת, קונה אחד', 'ברגע התשלום העסקה ננעלת במערכת. אי אפשר למכור את אותו דבר פעמיים.'],
            ['בעיה? הכסף קופא', 'כל צד יכול לדווח. הכסף מוקפא עד שהצוות מכריע, וכל הכרעה נשלחת לשני הצדדים עם נימוק.'],
            ['כל פעולה נרשמת', 'היסטוריה מלאה של כל עסקה, עם שעה ומי ביצע. שקוף לקונה, למוכר ולצוות.'],
          ].map(([h, p], i) => <div className="pledge" key={i}><span className="n">{i + 1}</span><div><h3>{h}</h3><p>{p}</p></div></div>)}
        </div>
      </section>

      <section className="wrap" aria-labelledby="nums">
        <div className="section-head"><div><span className="kicker">מתעדכן בזמן אמת מהמערכת</span><h2 id="nums">המספרים, בלי ייפוי</h2></div></div>
        <div className="numbers">
          <div><b>{stats ? ils(stats.protected) : '—'}</b><small>עברו דרך הנאמנות עד היום</small></div>
          <div><b>{stats ? ils(stats.in_escrow) : '—'}</b><small>מוחזקים ממש עכשיו</small></div>
          <div><b>{stats ? num(stats.completed) : '—'}</b><small>עסקאות שהושלמו</small></div>
          <div><b>{stats?.rating ? `★ ${Number(stats.rating).toFixed(1)}` : '—'}</b><small>דירוג ממוצע מ-{stats?.reviews || 0} חוות דעת</small></div>
        </div>
        {reviews.length > 0 && (
          <div className="quotes" style={{ marginTop: 36 }}>
            {reviews.map((r, i) => (
              <figure className="quote" key={i} style={{ margin: 0 }}>
                <span className="stars" aria-label={`${r.stars} כוכבים`}>{'★'.repeat(r.stars)}</span>
                <p>{r.body}</p>
                <footer>{r.author?.display_name?.split(' ')[0]} · קנה/תה {r.order?.listing?.title}</footer>
              </figure>
            ))}
          </div>
        )}
      </section>

      <section className="section wrap">
        <div className="band">
          <Guilloche seed="band" />
          <div style={{ position: 'relative' }}>
            <span className="kicker" style={{ color: 'rgba(255,255,255,.7)' }}>למוכרים</span>
            <h2>יש לך הזמנה שלא תנצל?</h2>
            <p>במקום להפסיד את כל הסכום, מכרו אותה למי שכן יכול לנסוע. פרסום חינם, ועמלה רק כשנמכר.</p>
            <Link href="/sell/" className="btn lg" style={{ marginTop: 22, background: '#F3EFE6', color: '#15171B', borderColor: '#F3EFE6' }}>פרסום פריט</Link>
          </div>
          <div className="calc">
            <label htmlFor="calc" style={{ fontWeight: 600 }}>מחיר מבוקש</label>
            <input id="calc" type="number" inputMode="numeric" min="0" value={calc} onChange={e => setCalc(e.target.value)} className="mono" />
            <div className="sum" style={{ margin: 0 }}>
              <div><span className="muted">עמלת SafeSafe ({fs.sellerPct}%)</span><span className="mono">−{ils(fs.seller)}</span></div>
            </div>
            <div className="out"><span>מגיע לחשבון שלך</span><b>{ils((+calc || 0) - fs.seller)}</b></div>
          </div>
        </div>
      </section>
    </>
  );
}

// Illustration of the app: deals waiting in the vault (demo content).
function PhoneDemo() {
  const rows = [
    { icon: 'bag', h: 212, t: 'אייפון 15 פרו', s: 'ממתין לאישור שלך', tone: 'vault', a: 2900 },
    { icon: 'tool', h: 28, t: 'שיפוץ מטבח, שלב 1', s: 'הכסף נעול', tone: 'warn', a: 1300 },
    { icon: 'ticket', h: 330, t: 'מלון אלמוג ביי', s: 'הושלם', tone: 'ok', a: 3150 },
  ];
  return (
    <figure className="phone" aria-label="דוגמה: עסקאות שמחכות בכספת באפליקציה">
      <div className="phone-in">
        <div className="phone-top">
          <div className="phone-bar"><span className="phone-brand"><Mark size={22} /><span className="brand-word" dir="ltr">Safe<i>Safe</i></span></span><small>דוגמה</small></div>
          <small className="phone-lbl">מוחזק בכספת עבורך</small>
          <b className="phone-sum num">{ils(4200)}</b>
          <div className="phone-acts"><span>+ עסקה חדשה</span><span>קישור לתשלום</span></div>
        </div>
        <div className="phone-list">
          {rows.map(r => (
            <div className="phone-row" key={r.t}><DealIcon icon={r.icon} h={r.h} size={38} /><div><b>{r.t}</b><small className={`t-${r.tone}`}>{r.s}</small></div><b className="num">{ils(r.a)}</b></div>
          ))}
          <div className="phone-ask"><b>האייפון הגיע?</b> בדקו אותו ואשרו. רק אז הכסף עובר למוכר.<div><span className="pa-ok">קיבלתי, לשחרר</span><span className="pa-no">יש בעיה</span></div></div>
        </div>
      </div>
    </figure>
  );
}
