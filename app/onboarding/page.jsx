'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/App';
import { Loading } from '@/components/Bits';
import { PhoneVerify } from '@/components/PhoneVerify';
import { IdUpload } from '@/components/IdUpload';
import { Details } from '@/components/Details';

// Account verification after signup: email (done by the confirmation link) → phone by SMS → ID number + photo.
export default function Onboarding() {
  const { user, profile, priv } = useApp();
  const router = useRouter();
  useEffect(() => { if (user === null) router.replace('/login/?next=/onboarding/'); }, [user, router]);
  if (!user || !profile) return <Loading />;

  const detailsOk = !!(priv?.address && priv?.zip && priv?.birth_date);
  const phoneOk = !!profile.phone_verified;
  const idOk = ['pending', 'verified'].includes(profile.id_status);
  const steps = [['אימייל', true], ['פרטים אישיים', detailsOk], ['טלפון', phoneOk], ['תעודה וסלפי', idOk]];
  const cur = !detailsOk ? 1 : !phoneOk ? 2 : !idOk ? 3 : 4;
  let pendingJoin = null; try { pendingJoin = localStorage.getItem('ss_join'); } catch {}

  return (
    <div className="wrap ob">
      <div className="page-head" style={{ borderBottom: 0, marginBottom: 8 }}><span className="kicker">אימות חשבון</span><h1>{cur === 4 ? 'החשבון מאומת' : 'אימות החשבון'}</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '58ch' }}>כדי שכל צד בעסקה יידע עם מי הוא סוגר, כל משתמש ממלא פרטים, מאמת טלפון ומעלה תעודה מזהה עם סלפי. זה לוקח כמה דקות.</p></div>
      <ol className="ob-steps">
        {steps.map(([t, ok], i) => <li key={t} className={ok ? 'done' : i === cur ? 'on' : ''}><span>{ok ? '✓' : i + 1}</span>{t}</li>)}
      </ol>
      <div className="ob-card">
        {cur === 1 && <><h2>פרטים אישיים</h2><p className="muted">הפרטים נשמרים מוצפנים, ורק את/ה וצוות הבדיקה רואים אותם.</p><Details /></>}
        {cur === 2 && <><h2>אימות טלפון</h2><p className="muted">נשלח הודעת SMS עם קוד חד-פעמי.</p><PhoneVerify initial={priv?.phone || user.user_metadata?.phone || ''} /></>}
        {cur === 3 && <><h2>תעודה מזהה וסלפי</h2><IdUpload /></>}
        {cur === 4 && <><h2>הכול מוכן</h2><p className="muted">{profile.id_status === 'pending' ? 'התעודה נמצאת בבדיקה. אפשר כבר להתחיל לפתוח עסקאות.' : 'אפשר לפתוח עסקאות בטוחות.'}</p>
          <div className="actions" style={{ marginTop: 16 }}>{pendingJoin && <Link href={`/join/?code=${pendingJoin}`} className="btn vault lg">המשך לעסקה שהוזמנת אליה</Link>}<Link href="/deal/" className={`btn ${pendingJoin ? 'ghost' : 'vault'} lg`}>פתיחת עסקה בטוחה</Link><Link href="/me/" className="btn ghost lg">לאזור האישי</Link></div></>}
      </div>
    </div>
  );
}
