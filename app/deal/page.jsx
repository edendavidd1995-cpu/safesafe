'use client';
import { useState } from 'react';
import Link from 'next/link';
import { DealIcon } from '@/components/Bits';
import { useApp } from '@/components/App';

export default function Deal() {
  const { toast } = useApp();
  const [f, setF] = useState({ what: '', amount: '', phone: '', role: 'buyer' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const send = e => { e.preventDefault(); toast('גרסת הדגמה: פתיחת עסקאות תיפתח בקרוב', 'ok'); };
  return (
    <div className="wrap">
      <div className="page-head"><span className="kicker">עסקה בטוחה</span><h1>פתיחת עסקה בכספת</h1>
        <p className="muted" style={{ marginTop: 10, maxWidth: '60ch' }}>הקונה משלם לכספת, והכסף עובר למוכר רק כשהקונה מאשר שקיבל.</p></div>
      <form className="deal-form" onSubmit={send}>
        <div className="field"><label>אני</label>
          <div className="actions" style={{ marginTop: 0 }}>
            <button type="button" className={`btn ${f.role === 'buyer' ? 'vault' : 'ghost'}`} onClick={() => setF({ ...f, role: 'buyer' })}>הקונה</button>
            <button type="button" className={`btn ${f.role === 'seller' ? 'vault' : 'ghost'}`} onClick={() => setF({ ...f, role: 'seller' })}>המוכר</button>
          </div></div>
        <div className="field"><label htmlFor="what">מה קונים?</label><input id="what" value={f.what} onChange={set('what')} placeholder="למשל: אייפון 15 פרו, 256GB, שחור" /></div>
        <div className="row2">
          <div className="field"><label htmlFor="amt">סכום (₪)</label><input id="amt" type="number" inputMode="numeric" min="1" value={f.amount} onChange={set('amount')} className="num" /></div>
          <div className="field"><label htmlFor="ph">{f.role === 'buyer' ? 'הטלפון של המוכר' : 'הטלפון של הקונה'}</label><input id="ph" type="tel" dir="ltr" value={f.phone} onChange={set('phone')} placeholder="05X-XXXXXXX" /></div>
        </div>
        <div className="deal-note"><DealIcon icon="lock" h={252} size={34} /><span>{f.role === 'buyer' ? 'המוכר יקבל הודעה ויאשר. הכסף יחכה בכספת עד שתאשרו שקיבלתם.' : 'הקונה יקבל קישור לתשלום. תראו שהכסף בכספת לפני שאתם מוסרים.'}</span></div>
        <button className="btn vault lg" type="submit">{f.role === 'buyer' ? 'שליחת בקשה למוכר' : 'שליחת קישור לקונה'}</button>
        <small className="muted">גרסת הדגמה. בגרסה החיה הכסף יוחזק אצל חברת סליקה מורשית. <Link href="/trust/">איך מוגנים</Link></small>
      </form>
    </div>
  );
}
