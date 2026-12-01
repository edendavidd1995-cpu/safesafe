'use client';
import { useState } from 'react';
import { sb, errText } from '@/lib/supabase';
import { useApp } from './App';
import { initials } from '@/lib/util';

// Personal details + profile photo (onboarding step and profile tab).
export function Details({ onDone }) {
  const { profile, priv, refreshProfile, toast } = useApp();
  const [f, setF] = useState({ legal_name: priv?.legal_name || profile?.display_name || '', address: priv?.address || '', city: priv?.city || profile?.city || '', zip: priv?.zip || '', birth_date: priv?.birth_date || '' });
  const [photo, setPhoto] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    setErr('');
    if (f.legal_name.trim().split(/\s+/).length < 2) return setErr('צריך שם פרטי ושם משפחה, כמו בתעודה');
    if (f.address.trim().length < 3) return setErr('חסרה כתובת');
    if (f.city.trim().length < 2) return setErr('חסרה עיר');
    if (!/^\d{5,7}$/.test(f.zip)) return setErr('מיקוד צריך להיות 7 ספרות');
    if (!f.birth_date) return setErr('חסר תאריך לידה');
    const age = (Date.now() - new Date(f.birth_date)) / (365.25 * 864e5);
    if (age < 18) return setErr('צריך להיות בני 18 ומעלה');
    setBusy(true);
    try {
      const a = await sb.from('profile_private').update({ legal_name: f.legal_name.trim(), address: f.address.trim(), city: f.city.trim(), zip: f.zip, birth_date: f.birth_date }).eq('id', profile.id);
      if (a.error) throw a.error;
      const upd = { city: f.city.trim() };
      if (photo) {
        if (photo.size > 5 * 1024 * 1024) throw new Error('התמונה גדולה מ-5MB');
        const path = `${profile.id}/avatar-${Date.now()}.${(photo.name.split('.').pop() || 'jpg').toLowerCase()}`;
        const up = await sb.storage.from('avatars').upload(path, photo, { contentType: photo.type, upsert: true });
        if (up.error) throw up.error;
        upd.avatar_url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      }
      const b = await sb.from('profiles').update(upd).eq('id', profile.id);
      if (b.error) throw b.error;
      await refreshProfile(); toast('הפרטים נשמרו', 'ok'); onDone && onDone();
    } catch (e) { setErr(errText(e)); }
    setBusy(false);
  };

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="dt-photo">
        <span className="avatar lg">{photo ? <img src={URL.createObjectURL(photo)} alt="" /> : profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : initials(profile?.display_name)}</span>
        <label className="btn ghost sm" style={{ cursor: 'pointer' }}>{profile?.avatar_url || photo ? 'החלפת תמונת פרופיל' : 'הוספת תמונת פרופיל'}<input type="file" accept="image/*" hidden onChange={e => setPhoto(e.target.files[0] || null)} /></label>
      </div>
      <div className="field"><label htmlFor="ln">שם מלא כמו בתעודה</label><input id="ln" value={f.legal_name} onChange={set('legal_name')} autoComplete="name" /></div>
      <div className="field"><label htmlFor="ad">כתובת (רחוב ומספר)</label><input id="ad" value={f.address} onChange={set('address')} autoComplete="street-address" /></div>
      <div className="row2">
        <div className="field"><label htmlFor="ci">עיר</label><input id="ci" value={f.city} onChange={set('city')} autoComplete="address-level2" /></div>
        <div className="field"><label htmlFor="zp">מיקוד</label><input id="zp" dir="ltr" inputMode="numeric" maxLength={7} value={f.zip} onChange={e => setF({ ...f, zip: e.target.value.replace(/\D/g, '') })} autoComplete="postal-code" className="num" /></div>
      </div>
      <div className="field"><label htmlFor="bd">תאריך לידה</label><input id="bd" type="date" value={f.birth_date} onChange={set('birth_date')} autoComplete="bday" /></div>
      <div className="err" role="alert">{err}</div>
      <button className="btn vault" onClick={save} disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'שומר…' : 'שמירה והמשך'}</button>
    </div>
  );
}
