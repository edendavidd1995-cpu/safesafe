'use client';
import { useState } from 'react';
import { uploadDoc, errText, sb } from '@/lib/supabase';
import { useApp } from './App';
import { validIsraeliId } from '@/lib/util';

export function IdUpload({ onDone }) {
  const { profile, priv, refreshProfile, toast, isAdmin } = useApp();
  const [file, setFile] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [idn, setIdn] = useState(priv?.id_number || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const st = profile?.id_status;

  if (st === 'verified') return <div className="banner ok"><span><b>הזהות אומתה.</b> אפשר לפרסם ולקבל כסף ממכירות.</span></div>;
  if (st === 'pending') return <div className="banner"><span><b>התעודה התקבלה ונמצאת בבדיקה.</b> אפשר כבר לפרסם. הכסף ממכירות ישתחרר אחרי האימות.</span>{isAdmin && <button className="btn sm" onClick={async () => { await sb.rpc('admin_verify_self_id'); refreshProfile(); }}>אימות עצמי (מנהל)</button>}</div>;

  const send = async () => {
    setErr('');
    const clean = idn.replace(/\D/g, '').padStart(9, '0');
    if (!validIsraeliId(idn)) return setErr('מספר תעודת הזהות לא תקין. בדקו את 9 הספרות, כולל ספרת הביקורת');
    if (!file) return setErr('צריך לצרף צילום של תעודת הזהות');
    if (!selfie) return setErr('צריך לצלם סלפי עם התעודה ליד הפנים');
    setBusy(true);
    try {
      const { error } = await sb.from('profile_private').update({ id_number: clean }).eq('id', profile.id);
      if (error) throw error;
      await uploadDoc(selfie, { kind: 'selfie' });
      await uploadDoc(file, { kind: 'identity' }); await refreshProfile(); toast('התעודה נשלחה לבדיקה', 'ok'); onDone && onDone();
    }
    catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      {st === 'rejected' && <div className="note bad">התעודה הקודמת נדחתה. העלו צילום ברור של כל התעודה.</div>}
      <p className="muted">כל משתמש מאמת זהות פעם אחת: מספר תעודה, צילום שלה וסלפי לזיהוי פנים. הקבצים נשמרים מוצפנים, ורק צוות הבדיקה רואה אותם.</p>
      <div className="field"><label htmlFor="idn">מספר תעודת זהות</label><input id="idn" dir="ltr" inputMode="numeric" maxLength={9} autoComplete="off" placeholder="9 ספרות" value={idn} onChange={e => setIdn(e.target.value.replace(/\D/g, ''))} className="num" /></div>
      <div className={`drop ${file ? 'has' : ''}`}>
        <label htmlFor="idf" style={{ fontWeight: 600 }}>צילום של תעודת הזהות (הצד עם התמונה)</label>
        <input id="idf" type="file" accept="image/*" capture="environment" onChange={e => setFile(e.target.files[0] || null)} />
        {file && <small className="muted">{file.name}</small>}
      </div>
      <div className={`drop ${selfie ? 'has' : ''}`}>
        <label htmlFor="sf" style={{ fontWeight: 600 }}>סלפי עם התעודה</label>
        <small className="muted">צלמו את הפנים שלכם כשאתם מחזיקים את התעודה ליד הפנים. הפנים והתמונה בתעודה צריכים להיראות ברור.</small>
        <input id="sf" type="file" accept="image/*" capture="user" onChange={e => setSelfie(e.target.files[0] || null)} />
        {selfie && <small className="muted">{selfie.name}</small>}
      </div>
      <div className="err" role="alert">{err}</div>
      <button className="btn vault" onClick={send} disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'מעלה…' : 'שליחה לאימות'}</button>
    </div>
  );
}
