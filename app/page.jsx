'use client';
import Link from 'next/link';
import { TypeGrid } from '@/components/DealType';
import { HOME_TYPES } from '@/lib/dealTypes';

// Landing page: sober and short. A safe, four steps, three protections. No example deals.
const I = {
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  scale: '<path d="M12 4v16M6 20h12M5 7h14M7 7l-3 6a3 3 0 0 0 6 0L7 7zM17 7l-3 6a3 3 0 0 0 6 0l-3-6z"/>',
};
function Ico({ d, size = 28, sw = 1.7 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
}

export default function Home() {
  return (
    <>
      <section className="hm-sky">
        <div className="wrap hm-hero">
          <div className="hm-text">
            <span className="h3-kick">לעסקאות עם אנשים שלא מכירים מהאינטרנט</span>
            <h1>בטוח שזה<br />בטוח.</h1>
            <p>הכסף נעול בכספת עד שכולם מאשרים.</p>
            <div className="lp-cta">
              <Link href="/deal/" className="btn lg vault">פתיחת עסקה בטוחה</Link>
            </div>
          </div>
          <div className="hm-art" aria-hidden="true">
            <span className="hm-sun" />
            <div className="hm-safe"><SafeArt /></div>
          </div>
        </div>
        <svg className="hm-wave" viewBox="0 0 1280 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 80 C 260 20, 520 30, 700 62 C 900 100, 1100 70, 1280 28 L1280 200 L0 200 Z" /></svg>
      </section>

      <section className="wrap hm-sec hm-types">
        <h2>על מה העסקה?</h2>
        <p>כספי נאמנות לכל עסקה: הכסף נעול עד שכולם מאשרים.</p>
        <TypeGrid types={HOME_TYPES} href={k => `/deal/?type=${k}`} />
      </section>

      <section className="wrap hm-sec" id="how">
        <h2>ארבעה צעדים</h2>
        <ol className="hm-steps">
          {['פותחים עסקה', 'הצד השני מאשר', 'הכסף ננעל', 'משחררים'].map((t, i) => <li key={t}><span>{i + 1}</span><b>{t}</b></li>)}
        </ol>
      </section>

      <section className="hm-alt">
        <div className="wrap hm-pills">
          {[[I.user, 'כל משתמש מאומת', 'טלפון, תעודת זהות וסלפי'], [I.lock, 'הכסף נעול', 'עד שכולם מאשרים'], [I.scale, 'יש מי שמכריע', 'במקרה של מחלוקת']].map(([d, t, s]) => (
            <div key={t}><i><Ico d={d} /></i><b>{t}</b><small>{s}</small></div>
          ))}
        </div>
      </section>
    </>
  );
}

function SafeArt() {
  return (
    <svg viewBox="0 0 200 200" width="240" height="240" fill="none" stroke="currentColor">
      <rect x="8" y="8" width="184" height="184" rx="26" strokeWidth="5" />
      <rect x="24" y="24" width="152" height="152" rx="16" strokeWidth="2" opacity=".35" />
      <circle cx="100" cy="100" r="56" strokeWidth="7" className="hm-ring" />
      <circle cx="100" cy="100" r="42" strokeWidth="2" strokeDasharray="3 6" opacity=".45" />
      <g strokeWidth="6" strokeLinecap="round" className="vwheel">
        <circle cx="100" cy="100" r="12" strokeWidth="5" />
        <line x1="100" y1="88" x2="100" y2="58" /><line x1="100" y1="112" x2="100" y2="142" />
        <line x1="88" y1="100" x2="58" y2="100" /><line x1="112" y1="100" x2="142" y2="100" />
      </g>
      <rect x="186" y="50" width="10" height="26" rx="3" fill="currentColor" stroke="none" />
      <rect x="186" y="124" width="10" height="26" rx="3" fill="currentColor" stroke="none" />
    </svg>
  );
}
