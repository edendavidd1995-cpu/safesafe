import Link from 'next/link';
import { TYPE_META } from '@/lib/dealTypes';

const P = {
  house: <><path d="M4 11.5 12 5l8 6.5V20H4z" /><path d="M10 20v-5h4v5" /></>,
  car: <><path d="M5 16v-4l2-5h10l2 5v4" /><path d="M3 16h18v3H3z" /><circle cx="7.5" cy="16" r="1.2" /><circle cx="16.5" cy="16" r="1.2" /></>,
  brief: <><rect x="3" y="7.5" width="18" height="12" rx="2" /><path d="M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2" /><path d="M3 12.5h18" /></>,
  bag: <><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" /><path d="M9 8a3 3 0 0 1 6 0" /></>,
  tool: <path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z" />,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M9.5 9.5H13a1.75 1.75 0 0 1 0 3.5h-2.5a1.75 1.75 0 0 0 0 3.5h4M12 8v1.5M12 16.5V18" /></>,
  hand: <><path d="M3 13l4-4 4 2 4-3 6 5" /><path d="M7 9v8l4 2 4-2 6-4" /></>,
  dots: <><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></>,
};
export function TypeIcon({ type, size = 22 }) {
  const n = TYPE_META[type]?.icon || 'dots';
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
}
export function TypeGrid({ types, href, onPick, current }) {
  return (
    <div className="tg">
      {types.map(k => {
        const m = TYPE_META[k], inner = <><i><TypeIcon type={k} /></i><b>{m.he}</b><small>{m.sub}</small></>;
        return href
          ? <Link key={k} href={href(k)} className="tg-it">{inner}</Link>
          : <button key={k} type="button" className="tg-it" aria-pressed={current === k} onClick={() => onPick(k)}>{inner}</button>;
      })}
    </div>
  );
}
