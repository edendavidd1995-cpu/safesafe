'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { MCATS, ITEM_LIST } from '@/lib/market';
import { Loading, Empty } from '@/components/Bits';
import { CatIcon, ItemCard } from '@/components/Market';

export default function Page() { return <Suspense fallback={<Loading />}><Market /></Suspense>; }

function Market() {
  const sp = useSearchParams();
  const router = useRouter();
  const cat = sp.get('cat') || '';
  const [q, setQ] = useState(sp.get('q') || '');
  const [sort, setSort] = useState('new');
  const [rows, setRows] = useState(null);

  useEffect(() => {
    setRows(null);
    let r = sb.from('items').select(ITEM_LIST).in('status', ['active', 'reserved']);
    if (cat) r = r.eq('category', cat);
    const term = (sp.get('q') || '').trim().replace(/[%,()]/g, ' ');
    if (term) r = r.or(`title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%`);
    r = sort === 'low' ? r.order('price') : sort === 'high' ? r.order('price', { ascending: false }) : r.order('created_at', { ascending: false });
    r.limit(60).then(({ data }) => setRows(data || []));
  }, [cat, sp, sort]);

  const go = (c, term = q) => {
    const u = new URLSearchParams();
    if (c) u.set('cat', c);
    if (term.trim()) u.set('q', term.trim());
    router.push(`/market/${u.toString() ? '?' + u : ''}`);
  };

  return (
    <div className="wrap mk">
      <section className="mk-hero">
        <div>
          <span className="h3-kick">קנייה ומכירה בכספת</span>
          <h1>קונים מאנשים.<br /><em>הכסף מחכה בכספת.</em></h1>
          <p>חופשה שלא תספיקו לנצל, טלפון, רהיט או כרטיס להופעה. כל מודעה נבדקת על ידי הצוות, וכל תשלום נכנס לכספת עד שהקונה מאשר שקיבל.</p>
        </div>
        <div className="mk-hero-act">
          <Link href="/market/sell/" className="btn vault lg">+ מכירה חדשה</Link>
          <small className="muted">פרסום חינם · 3% עמלה רק כשנמכר, חצי-חצי</small>
        </div>
      </section>

      <form className="mk-search" onSubmit={e => { e.preventDefault(); go(cat); }} role="search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="מה מחפשים? למשל: אילת, אייפון, ספה" aria-label="חיפוש" />
        <button className="btn vault">חיפוש</button>
      </form>

      <nav className="mk-cats" aria-label="קטגוריות">
        <button type="button" aria-pressed={!cat} onClick={() => go('')}><span><CatIcon cat="all" /></span>הכול</button>
        {Object.entries(MCATS).map(([k, c]) => (
          <button type="button" key={k} aria-pressed={cat === k} onClick={() => go(k)} style={{ '--h': c.h }}><span><CatIcon cat={k} /></span>{c.he}</button>
        ))}
      </nav>

      <div className="mk-bar">
        <b>{cat ? MCATS[cat]?.he : 'כל המודעות'}{sp.get('q') ? ` · "${sp.get('q')}"` : ''}</b>
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="מיון" style={{ width: 'auto' }}>
          <option value="new">החדשות ביותר</option><option value="low">מחיר: מהזול ליקר</option><option value="high">מחיר: מהיקר לזול</option>
        </select>
      </div>

      {rows === null ? <Loading /> : rows.length
        ? <div className="mk-grid">{rows.map(it => <ItemCard key={it.id} item={it} />)}</div>
        : <Empty>עוד אין כאן מודעות. <Link href="/market/sell/" className="link">רוצים להיות הראשונים?</Link></Empty>}

      <section className="mk-how">
        <div><b>1</b><span><strong>מוצאים משהו</strong>כל מודעה עוברת בדיקה של הצוות, כולל קבלות ואישורי הזמנה.</span></div>
        <div><b>2</b><span><strong>משלמים לכספת</strong>הכסף לא מגיע למוכר. הוא נעול בכספת ומחכה.</span></div>
        <div><b>3</b><span><strong>מקבלים ובודקים</strong>במסירה, במשלוח או בהעברה לשם שלכם.</span></div>
        <div><b>4</b><span><strong>מאשרים</strong>רק אז הכסף עובר למוכר. משהו לא בסדר? פותחים מחלוקת.</span></div>
      </section>
    </div>
  );
}
