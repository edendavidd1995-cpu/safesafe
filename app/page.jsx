'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ils } from '@/lib/util';
import { MCATS } from '@/lib/market';
import { CatIcon } from '@/components/Market';

// Landing page: SafeSafe = the vault for deals between people who met online.
export default function Home() {
  return (
    <>
      {/* hero: sky, a sun-like vault dial rising over a wave */}
      <section className="nv-sky">
        <div className="wrap nv-hero">
          <span className="h3-kick">לעסקאות עם אנשים שלא מכירים מהאינטרנט</span>
          <h1>בטוח שזה <em>בטוח</em>.</h1>
          <p>לא מכירים את הצד השני? לא צריך. SafeSafe מחזיקה את הכסף ומשחררת אותו רק כשכולם מאשרים.</p>
          <div className="lp-cta">
            <Link href="/deal/" className="btn lg vault">פתיחת עסקה בטוחה</Link>
            <Link href="#how" className="btn lg ghost">איך זה עובד</Link>
          </div>
          <VaultDial />
        </div>
        <svg className="nv-wave" viewBox="0 0 1280 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 C 260 20, 520 30, 700 70 C 900 115, 1100 80, 1280 30 L1280 260 L0 260 Z" /></svg>
      </section>

      {/* what protects you */}
      <section className="wrap nv-feat" aria-label="למה זה בטוח">
        {[
          [I.shield, 'אף אחד לא נוגע בכסף', 'גם לא אנחנו. הכסף זז רק לפי התנאים ששני הצדדים אישרו מראש.'],
          [I.user, 'כל משתמש מאומת', 'טלפון, תעודת זהות וסלפי עם התעודה. יודעים בדיוק עם מי סוגרים.'],
          [I.flag, 'מחלוקת? יש מי שמכריע', 'צוות SafeSafe בודק את הראיות ומחליט אם לשחרר את הכסף או להחזיר אותו.'],
        ].map(([d, t, p]) => (
          <div className="nv-f" key={t}><Ico d={d} size={30} sw={1.6} /><b>{t}</b><p>{p}</p></div>
        ))}
      </section>

      {/* marketplace teaser */}
      <section className="wrap mk-teaser">
        <div className="mk-teaser-t">
          <span className="kicker">קנייה ומכירה בכספת</span>
          <h2>יש לכם חופשה שלא תספיקו לנצל? <em>מוכרים אותה כאן.</em></h2>
          <p>מפרסמים חופשה, כרטיס להופעה, טלפון או רהיט, עם תמונות, קבלות ואישורי הזמנה. הצוות בודק כל מודעה, והקונה משלם לכספת.</p>
          <div className="lp-cta" style={{ justifyContent: 'flex-start' }}><Link href="/market/sell/" className="btn vault lg">+ מכירה חדשה</Link><Link href="/market/" className="btn ghost lg">לכל המודעות</Link></div>
        </div>
        <div className="mk-teaser-cats">
          {Object.entries(MCATS).slice(0, 8).map(([k, c]) => <Link key={k} href={`/market/?cat=${k}`} style={{ '--h': c.h }}><span><CatIcon cat={k} size={24} /></span>{c.he}</Link>)}
        </div>
      </section>

      {/* banner */}
      <section className="wrap">
        <div className="lp-banner">
          <div><b>מוכר ביקש העברה מראש?</b><span>במקום להעביר לו כסף ולקוות לטוב, שלחו לו בקשה לעסקה בכספת. מוכר אמיתי לא יתנגד.</span></div>
          <Link href="/deal/" className="btn lg lp-banner-btn">שליחת בקשה למוכר</Link>
        </div>
      </section>

      {/* how it works */}
      <section className="wrap lp-sec" id="how">
        <div className="lp-text">
          <span className="kicker">איך זה עובד</span>
          <h2>ארבעה צעדים, והכסף מוגן לאורך כל הדרך</h2>
          <ol className="lp-steps">
            <li><b>פותחים עסקה</b><span>על מה העסקה, כמה היא עולה וכמה זמן הכסף יישאר בכספת. מקבלים קוד וקישור ושולחים לצד השני בוואטסאפ.</span></li>
            <li><b>שני הצדדים מאשרים</b><span>הצד השני רואה בדיוק את אותם תנאים. הוא מאשר, דוחה או מציע שינוי, והכסף לא זז עד שכולם הסכימו.</span></li>
            <li><b>הכסף ננעל בכספת</b><span>המשלם מפקיד בכרטיס, בהעברה, בביט או ב-Apple Pay. המקבל רואה שהכסף מחכה לו, אבל אף אחד לא יכול לגעת בו.</span></li>
            <li><b>משחררים ומושכים</b><span>כשהעסקה הושלמה, כל הצדדים מאשרים והכסף עובר למקבל, ישר לחשבון הבנק. משהו השתבש? פותחים מחלוקת והכסף נשאר נעול.</span></li>
          </ol>
        </div>
        <VaultArt />
      </section>

      {/* payer / payee */}
      <section className="wrap lp-sec rev">
        <div className="lp-text">
          <span className="kicker">למי שמשלם</span>
          <h2>לא צריך לסמוך על מישהו שלא פגשתם</h2>
          <p>רוב ההונאות ברשת מתחילות ב"תעביר לי ואשלח לך". ב-SafeSafe הכסף לא מגיע לצד השני עד שאתם מאשרים שקיבלתם מה שסיכמתם, אז אין לו סיבה לעקוץ ואין לו איך.</p>
          <ul className="lp-checks"><li>הכסף נעול עד שאתם מאשרים</li><li>משהו לא בסדר? הכסף נשאר נעול עד הכרעה</li><li>הצד השני מאומת בתעודה ובטלפון</li></ul>
        </div>
        <div className="lp-card">
          <span className="lp-card-tag t-ok">✓ הכסף בכספת</span>
          <b className="num">{ils(2900)}</b>
          <span>אייפון 15 פרו · ממתין למסירה</span>
          <div className="lp-bar"><i style={{ width: '50%' }} /></div>
          <small>אושר · <b>נעול</b> · שוחרר · נמשך</small>
        </div>
      </section>

      <section className="wrap lp-sec">
        <div className="lp-text">
          <span className="kicker">למי שמקבל את הכסף</span>
          <h2>יודעים שהכסף קיים לפני שמוסרים</h2>
          <p>מוכרים, בעלי מקצוע ומשכירי דירות: נגמרו ההעברות שחוזרות, הצ'קים בלי כיסוי והלקוחות שנעלמים. ברגע שהצד השני מפקיד, אתם רואים שהכסף נעול בכספת ומחכה לכם.</p>
          <ul className="lp-checks"><li>הכסף נעול לפני שמתחילים</li><li>העברה ישירה לחשבון הבנק שלכם</li><li>מחליטים יחד מי משלם את העמלה</li></ul>
        </div>
        <div className="lp-card">
          <span className="lp-card-tag t-vault">הכסף הופקד בכספת</span>
          <b className="num">{ils(12000)}</b>
          <span>שיפוץ מטבח, שלב 1 · נעול 14 ימים</span>
          <div className="lp-bar"><i style={{ width: '35%' }} /></div>
          <small>הכסף ישתחרר אליכם כשכל הצדדים יאשרו</small>
        </div>
      </section>

      {/* facts */}
      <section className="wrap lp-nums">
        <div><b className="num">3%</b><small>עמלה כוללת, ומחליטים יחד מי משלם</small></div>
        <div><b className="num">₪0</b><small>לפתוח עסקה ולהזמין את הצד השני</small></div>
        <div><b className="num">עד 365 ימים</b><small>הכסף נעול כמה זמן שתבחרו</small></div>
      </section>

      {/* important */}
      <section className="wrap lp-note" aria-labelledby="note">
        <h2 id="note">חשוב לדעת</h2>
        <p>SafeSafe נמצאת בגרסת הדגמה, והתשלומים באתר מדומים. בגרסה החיה הכסף יוחזק אצל חברת סליקה מורשית ולא אצל SafeSafe, ו-SafeSafe תיתן רק את ההוראה לשחרר או להחזיר אותו. השימוש בשירות כפוף ל<Link href="/terms/">תקנון</Link> ול<Link href="/privacy/">מדיניות הפרטיות</Link>.</p>
      </section>
    </>
  );
}

function VaultArt() {
  return (
    <div className="lp-art" aria-hidden="true">
      <svg viewBox="0 0 200 200" width="220" height="220" fill="none" stroke="currentColor">
        <rect x="6" y="6" width="188" height="188" rx="26" strokeWidth="5" />
        <rect x="22" y="22" width="156" height="156" rx="16" strokeWidth="2" opacity=".5" />
        <circle cx="100" cy="100" r="60" strokeWidth="5" />
        <circle cx="100" cy="100" r="46" strokeWidth="2" strokeDasharray="3 6" opacity=".6" />
        <g className="vwheel" strokeWidth="6" strokeLinecap="round">
          <circle cx="100" cy="100" r="13" strokeWidth="5" />
          <line x1="100" y1="87" x2="100" y2="52" /><line x1="100" y1="113" x2="100" y2="148" />
          <line x1="87" y1="100" x2="52" y2="100" /><line x1="113" y1="100" x2="148" y2="100" />
        </g>
        <rect x="186" y="46" width="10" height="28" rx="3" fill="currentColor" /><rect x="186" y="126" width="10" height="28" rx="3" fill="currentColor" />
      </svg>
      <span className="lp-art-pill">נעול בכספת</span>
    </div>
  );
}

const I = {
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10h18"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14 10h4M14 13h3"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
};
function Ico({ d, size = 20, sw = 1.9 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
}

// Demo vault: a live countdown on a safe dial, with what happened around it.
function VaultDial() {
  const [left, setLeft] = useState(2 * 86400 + 14 * 3600 + 8 * 60 + 42);
  useEffect(() => { const t = setInterval(() => setLeft(v => (v > 0 ? v - 1 : 7 * 86400)), 1000); return () => clearInterval(t); }, []);
  const total = 7 * 86400, pct = 1 - left / total, r = 150, c = 2 * Math.PI * r;
  const p2 = n => String(n).padStart(2, '0');
  const clock = `${Math.floor(left / 86400)}:${p2(Math.floor(left % 86400 / 3600))}:${p2(Math.floor(left % 3600 / 60))}:${p2(left % 60)}`;
  return (
    <div className="nv-stage" aria-label="דוגמה: כספת עם ספירה לאחור">
      <div className="nv-dial">
        <svg viewBox="0 0 380 380" aria-hidden="true">
          <defs><linearGradient id="nvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: 'var(--dial-a1)' }} /><stop offset="1" style={{ stopColor: 'var(--dial-a2)' }} /></linearGradient></defs>
          {Array.from({ length: 60 }, (_, i) => {
            const a = i * 6 * Math.PI / 180, r1 = 178, r2 = i % 5 ? 172 : 166;
            return <line key={i} x1={190 + r1 * Math.sin(a)} y1={190 - r1 * Math.cos(a)} x2={190 + r2 * Math.sin(a)} y2={190 - r2 * Math.cos(a)} strokeWidth="2" style={{ stroke: 'var(--dial-tick)', strokeOpacity: i % 5 ? .18 : .45 }} />;
          })}
          <circle cx="190" cy="190" r={r} fill="none" strokeWidth="14" style={{ stroke: 'var(--dial-track)' }} />
          <circle className="nv-arc" cx="190" cy="190" r={r} fill="none" stroke="url(#nvg)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 190 190)" />
        </svg>
        <div className="nv-in"><div><small>SS-100233</small><b className="num">{ils(2900)}</b><span><Ico d={I.lock} size={16} /> נעול · <span className="num" dir="ltr">{clock}</span></span></div></div>
      </div>
      <div className="nv-glass nv-g1"><i><Ico d={I.check} sw={2.4} /></i><div><b>טל מימון אישר</b><small>המוכר אישר לשחרר</small></div></div>
      <div className="nv-glass nv-g2"><i><Ico d={I.id} /></i><div><b>זהות מאומתת</b><small>ת״ז וסלפי נבדקו</small></div></div>
      <div className="nv-glass nv-g3"><i><Ico d={I.card} /></i><div><b>הופקד בכרטיס</b><small>לפני 3 ימים · {ils(2943.5)}</small></div></div>
      <div className="nv-glass nv-g4"><i><Ico d={I.clock} /></i><div><b>ממתין לאישור שלך</b><small>שחרור אחרי קבלת המוצר</small></div></div>
    </div>
  );
}
