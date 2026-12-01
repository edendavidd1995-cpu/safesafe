'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/App';
import { Loading } from '@/components/Bits';
import { PhoneVerify } from '@/components/PhoneVerify';
import { IdUpload } from '@/components/IdUpload';

// Account verification after signup: email (done by the confirmation link) → phone by SMS → ID number + photo.
export default function Onboarding() {
  const { user, profile, priv } = useApp();
  const router = useRouter();
  useEffect(() => { if (user === null) router.replace('/login/?next=/onboarding/'); }, [user, router]);
  if (!user || !profile) return <Loading />;

  const phoneOk = !!profile.phone_verified;
  const idOk = ['pending', 'verified'].includes(profile.id_status);
  const steps = [['אימייל', true], ['טלפון', phoneOk], ['תעודת זהות', idOk]];
  const cur = !phoneOk ? 1 : !idOk ? 2 : 3;

  return (
    <div className="wrap ob">
      <div className="page-head" style={{ borderBottom: 0, marginBottom: 8 }}><span className="kicker">אימות חשבון</span><h1>{cur === 3 ? 'החשבון מאומת' : 'עוד שני צעדים קצרים'}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '58ch' }}>כדי שכל צד בעסקה יידע עם מי הוא סוגר, כל משתמש מאמת אימייל, טלפון ותעודת זהות. זה לוקח פחות משתי דקות.</p></div>
      <ol className="ob-steps">
        {steps.map(([t, ok], i) => <li key={t} className={ok ? 'done' : i === cur ? 'on' : ''}><span>{ok ? '✓' : i + 1}</span>{t}</li>)}
      </ol>
      <div className="ob-card">
        {cur === 1 && <><h2>אימות טלפון</h2><p className="muted">נשלח הודעת SMS עם קוד חד-פעמי.</p><PhoneVerify initial={priv?.phone || user.user_metadata?.phone || ''} /></>}
        {cur === 2 && <><h2>תעודת זהות</h2><IdUpload /></>}
        {cur === 3 && <><h2>הכול מוכן</h2><p className="muted">{profile.id_status === 'pending' ? 'התעודה נמצאת בבדיקה. אפשר כבר להתחיל לפתוח עסקאות.' : 'אפשר לפתוח עסקאות בטוחות.'}</p>
          <div className="actions" style={{ marginTop: 16 }}><Link href="/deal/" className="btn vault lg">פתיחת עסקה בטוחה</Link><Link href="/me/" className="btn ghost lg">לאזור האישי</Link></div></>}
      </div>
    </div>
  );
}
