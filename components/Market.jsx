'use client';
import Link from 'next/link';
import { MCATS, catIcon, photoUrl, saving, ITEM_STATUS } from '@/lib/market';
import { ils } from '@/lib/util';

export function CatIcon({ cat, size = 22, sw = 1.8 }) {
  const c = MCATS[cat];
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: catIcon(c ? c.icon : cat) }} />;
}

// Cover photo, or a tinted placeholder with the category icon
export function ItemPhoto({ item, idx = 0, className = '' }) {
  const p = item.photos?.[idx];
  const h = MCATS[item.category]?.h ?? 160;
  if (p) return <img className={`mk-photo ${className}`} src={photoUrl(p)} alt="" loading="lazy" />;
  return <div className={`mk-photo mk-ph ${className}`} style={{ '--h': h }}><CatIcon cat={item.category} size={44} sw={1.4} /></div>;
}

export function ItemCard({ item, mine }) {
  const off = saving(item);
  const st = ITEM_STATUS[item.status];
  return (
    <Link href={`/market/item/?id=${item.id}`} className="mk-card">
      <div className="mk-card-img">
        <ItemPhoto item={item} />
        {item.status === 'reserved' && <span className="mk-flag">הכסף בכספת</span>}
        {item.status === 'sold' && <span className="mk-flag">נמכר</span>}
        {off > 0 && item.status === 'active' && <span className="mk-off">{off}% הנחה</span>}
      </div>
      <div className="mk-card-body">
        <span className="mk-cat"><CatIcon cat={item.category} size={14} /> {MCATS[item.category]?.he}{item.city ? ` · ${item.city}` : ''}</span>
        <b className="mk-title">{item.title}</b>
        <div className="mk-price"><b className="num">{ils(item.price)}</b>{item.original_price > item.price && <s className="num">{ils(item.original_price)}</s>}</div>
        <div className="mk-badges">
          {item.proof_ok && <span className="mk-b ok">✓ מסמכים נבדקו</span>}
          {item.seller?.id_status === 'verified' && <span className="mk-b">מוכר מאומת</span>}
          {mine && st && <span className={`chip ${st[1]}`}>{st[0]}</span>}
        </div>
      </div>
    </Link>
  );
}
