'use client';
import Link from 'next/link';
import { ils, num } from '@/lib/util';
import { useApp } from '@/components/App';
import { DealIcon, Mark } from '@/components/Bits';

// Landing page: SafeSafe = the vault for deals between people who met online.
export default function Home() {
  const { stats } = useApp();
  return (
    <>
      {/* hero */}
      <section className="lp-hero">
        <div className="wrap lp-hero-in">
          <span className="h3-kick">לעסקאות עם אנשים שלא מכירים מהאינטרנט</span>
          <h1>פשוט לסגור עסקה.<br /><em>בלי לפחד.</em></h1>
          <p>מצאתם משהו ביד2, בפייסבוק או באינסטגרם? משלמים לכספת של SafeSafe, והכסף עובר למוכר רק כשקיבלתם בדיוק את מה ששילמתם עליו.</p>
          <div className="lp-cta">
            <Link href="/deal/" className="btn lg vault">פתיחת עסקה בטוחה</Link>
            <Link href="#how" className="btn lg ghost">איך זה עובד</Link>
          </div>
          <div className="lp-stores" aria-label="האפליקציה בקרוב">
            <span><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-1.9-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.9C6.1 7 4.5 8 3.6 9.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.3-.8 2 .8 3.3.8 2.2-1.3 3-2.5c1-1.4 1.3-2.7 1.4-2.8-.1 0-2.7-1-2.7-4.5zM14 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.7.7-1.2 1.9-1.1 3.1 1.2.1 2.3-.6 3-1.4z" /></svg>App Store<small>בקרוב</small></span>
            <span><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 2.5l11.2 9.5L4 21.5c-.4-.2-.6-.6-.6-1.1V3.6c0-.5.2-.9.6-1.1zm12.6 10.7l2.9 1.7c.9.5.9 1.6 0 2.1l-3 1.7-3.1-2.7 3.2-2.8zM15.2 12L5.4 2l11.2 6.4-1.4 3.6zm0 0l1.4 3.6L5.4 22l9.8-10z" /></svg>Google Play<small>בקרוב</small></span>
          </div>
          <PhoneDemo />
        </div>
      </section>

      {/* tiles */}
      <section className="wrap lp-tiles" aria-label="מה אפשר לעשות">
        {[
          ['bag', 252, 'קונים מאדם זר', 'משלמים לכספת, לא למוכר. הכסף לא הולך לאיבוד.'],
          ['lock', 212, 'מוכרים לאדם זר', 'רואים שהכסף כבר מחכה, ומוסרים בראש שקט.'],
          ['web', 190, 'קישור לתשלום בטוח', 'שולחים קישור בוואטסאפ, והקונה משלם לכספת.'],
          ['tool', 28, 'בעיה? הכסף קופא', 'אחד הצדדים מדווח, והצוות שלנו מכריע.'],
        ].map(([i, h, t, d]) => (
          <div className="lp-tile" key={t}><DealIcon icon={i} h={h} size={52} /><b>{t}</b><span>{d}</span></div>
        ))}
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
          <h2>ארבעה צעדים, והכסף שלכם מוגן לאורך כל הדרך</h2>
          <ol className="lp-steps">
            <li><b>פותחים עסקה</b><span>מה קונים, כמה זה עולה והטלפון של המוכר. המוכר מקבל הודעה ומאשר.</span></li>
            <li><b>משלמים לכספת</b><span>הכסף ננעל אצל חברת סליקה מורשית. המוכר רואה שהוא מחכה לו, אבל לא יכול לגעת בו.</span></li>
            <li><b>מקבלים ובודקים</b><span>במסירה, בשליח או בדואר. יש זמן לבדוק שהכול תקין.</span></li>
            <li><b>הכסף משתחרר</b><span>מאשרים שקיבלתם, והכסף עובר למוכר. לא קיבלתם? הכסף חוזר אליכם.</span></li>
          </ol>
        </div>
        <VaultArt />
      </section>

      {/* buyer / seller */}
      <section className="wrap lp-sec rev">
        <div className="lp-text">
          <span className="kicker">לקונים</span>
          <h2>לא צריך לסמוך על מישהו שלא פגשתם</h2>
          <p>רוב ההונאות ברשת מתחילות ב"תעביר לי ואשלח לך". ב-SafeSafe הכסף לא מגיע למוכר עד שאתם מאשרים שקיבלתם, אז אין לו סיבה לעקוץ ואין לו איך.</p>
          <ul className="lp-checks"><li>החזר מלא אם לא קיבלתם</li><li>זמן לבדוק לפני שהכסף משתחרר</li><li>כל מוכר מאומת בתעודה ובטלפון</li></ul>
        </div>
        <div className="lp-card">
          <span className="lp-card-tag t-ok">✓ הכסף בכספת</span>
          <b className="num">{ils(2900)}</b>
          <span>אייפון 15 פרו · ממתין למסירה</span>
          <div className="lp-bar"><i style={{ width: '50%' }} /></div>
          <small>שולם · <b>נעול</b> · נמסר · שוחרר</small>
        </div>
      </section>

      <section className="wrap lp-sec">
        <div className="lp-text">
          <span className="kicker">למוכרים</span>
          <h2>יודעים שהכסף קיים לפני שמוסרים</h2>
          <p>נגמרו ההעברות שחוזרות, הצ'קים בלי כיסוי והקונים שנעלמים. ברגע שהקונה משלם, אתם רואים שהכסף נעול בכספת ומחכה לכם.</p>
          <ul className="lp-checks"><li>הכסף נעול לפני המסירה</li><li>העברה ישירה לחשבון הבנק שלכם</li><li>עמלה רק כשהעסקה מצליחה</li></ul>
        </div>
        <div className="lp-card">
          <span className="lp-card-tag t-vault">התקבל תשלום בכספת</span>
          <b className="num">{ils(1450)}</b>
          <span>אופניים חשמליים · הקונה שילם</span>
          <div className="lp-bar"><i style={{ width: '25%' }} /></div>
          <small>הכסף ישתחרר אליכם אחרי שהקונה יאשר</small>
        </div>
      </section>

      {/* numbers */}
      <section className="wrap lp-nums">
        <div><b className="num">{stats ? ils(stats.protected) : '—'}</b><small>עברו דרך הכספת</small></div>
        <div><b className="num">{stats ? ils(stats.in_escrow) : '—'}</b><small>מוחזקים בכספת עכשיו</small></div>
        <div><b className="num">{stats ? num(stats.completed) : '—'}</b><small>עסקאות שהושלמו</small></div>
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
      <span className="lp-art-pill">נעול 🔒</span>
    </div>
  );
}

// Illustration of the app: deals waiting in the vault (demo content).
function PhoneDemo() {
  const rows = [
    { icon: 'bag', h: 212, t: 'אייפון 15 פרו', s: 'ממתין לאישור שלך', tone: 'vault', a: 2900 },
    { icon: 'web', h: 190, t: 'אופניים חשמליים', s: 'הכסף נעול', tone: 'warn', a: 1450 },
    { icon: 'lock', h: 262, t: 'PlayStation 5', s: 'הושלם', tone: 'ok', a: 1600 },
  ];
  return (
    <figure className="phone" aria-label="דוגמה: עסקאות שמחכות בכספת באפליקציה">
      <div className="phone-in">
        <div className="phone-top">
          <div className="phone-bar"><span className="phone-brand"><Mark size={22} /><span className="brand-word" dir="ltr">Safe<i>Safe</i></span></span><small>דוגמה</small></div>
          <small className="phone-lbl">מוחזק בכספת עבורך</small>
          <b className="phone-sum num">{ils(4350)}</b>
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
