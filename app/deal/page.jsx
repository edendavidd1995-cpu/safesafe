'use client';
import { useState } from 'react';
import Link from 'next/link';
import { DEAL_CATS, DealIcon } from '@/components/Bits';

export default function Deal() {
  const [sel, setSel] = useState(null);
  const c = DEAL_CATS.find(x => x.k === sel);
  return (
    <div className="wrap">
      <div className="page-head"><span className="kicker">עסקה בטוחה</span><h1>על מה העסקה?</h1>
        <p className="muted" style={{ marginTop: 10, maxWidth: '60ch' }}>הקונה משלם לכספת, והכסף עובר למוכר רק כשהקונה מאשר שקיבל. בחרו סוג עסקה.</p></div>
      <div className="deal-grid">
        {DEAL_CATS.map(x => (
          <button key={x.k} className="deal-card" aria-pressed={sel === x.k} onClick={() => setSel(x.k)}>
            <DealIcon icon={x.icon} h={x.h} size={52} />
            <div><b>{x.he}</b><small>{x.d}</small></div>
            <span className={`tag ${x.live ? 'live' : ''}`}>{x.live ? 'פעיל' : 'בקרוב'}</span>
          </button>
        ))}
      </div>
      {c && (c.live ? (
        <div className="deal-panel">
          <h2 style={{ fontSize: 24 }}>הזמנות וכרטיסים</h2>
          <p className="muted" style={{ marginTop: 6 }}>הקטגוריה הזו כבר פעילה: מוכרים הזמנה שלא תנצלו, או קונים הזמנה בהגנה מלאה.</p>
          <div className="actions" style={{ marginTop: 16 }}><Link href="/search/" className="btn vault lg">לקנות</Link><Link href="/sell/" className="btn ghost lg">למכור</Link></div>
        </div>
      ) : (
        <div className="deal-panel">
          <h2 style={{ fontSize: 24 }}>{c.he}: בקרוב</h2>
          <p className="muted" style={{ marginTop: 6 }}>אנחנו פותחים את הכספת לעוד סוגי עסקאות בהדרגה. בינתיים אפשר לקנות ולמכור הזמנות וכרטיסים.</p>
          <div className="actions" style={{ marginTop: 16 }}><Link href="/search/" className="btn ghost lg">ללוח הזמנות וכרטיסים</Link></div>
        </div>
      ))}
      <div className="deal-steps">
        {[['משלמים לכספת', 'הקונה משלם, והכסף ננעל.'], ['הכסף נעול', 'המוכר רואה שהכסף מחכה לו.'], ['מקבלים', 'המוכר מוסר, הקונה בודק.'], ['הכסף משתחרר', 'הקונה מאשר, והמוכר מקבל.']]
          .map(([t, d], i) => <div key={t}><span>{i + 1}</span><b>{t}</b><small>{d}</small></div>)}
      </div>
    </div>
  );
}
