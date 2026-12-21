export const FEE = 0.10; // default; the live value comes from app_settings
export const DEFAULT_SETTINGS = { fee_pct: 10, fee_payer: 'seller' };
export function feeSplit(price, s = DEFAULT_SETTINGS) {
  const pct = Number(s?.fee_pct ?? 10), payer = s?.fee_payer || 'seller';
  const total = Math.round((Number(price) || 0) * pct / 100);
  const seller = payer === 'seller' ? total : payer === 'buyer' ? 0 : Math.round(total / 2);
  return { total, seller, buyer: total - seller, pct, payer,
    sellerPct: payer === 'seller' ? pct : payer === 'buyer' ? 0 : pct / 2,
    buyerPct: payer === 'buyer' ? pct : payer === 'seller' ? 0 : pct / 2 };
}

export const CATS = {
  hotel:    { he: 'מלונות',        one: 'הזמנת מלון',     code: 'HTL', place: 'מלון',   dated: 'צ\'ק-אין' },
  vacation: { he: 'חבילות נופש',   one: 'חבילת נופש',     code: 'PKG', place: 'חבילה',  dated: 'יציאה' },
  concert:  { he: 'הופעות',        one: 'כרטיס להופעה',   code: 'CNC', place: 'מקום',   dated: 'תאריך' },
  sports:   { he: 'ספורט',         one: 'כרטיס למשחק',    code: 'SPT', place: 'אצטדיון', dated: 'תאריך' },
  festival: { he: 'פסטיבלים',      one: 'כרטיס לפסטיבל',  code: 'FST', place: 'מתחם',   dated: 'פתיחה' },
  cruise:   { he: 'הפלגות',        one: 'הפלגה',          code: 'CRS', place: 'אונייה',  dated: 'הפלגה' },
  flight:   { he: 'טיסות',         one: 'כרטיס טיסה',     code: 'FLT', place: 'חברה',   dated: 'המראה', soon: true },
};
export const CAT_KEYS = ['hotel', 'concert', 'sports', 'festival', 'vacation', 'cruise', 'flight'];

const isStay = c => ['hotel', 'vacation', 'cruise'].includes(c);

export function steps(cat) {
  const stay = isStay(cat);
  return [
    { t: 'שולם', d: 'הכסף מוחזק בנאמנות. המוכר לא יכול לגעת בו.' },
    { t: stay ? 'השם הועבר' : 'הכרטיס הועבר', d: stay ? 'המוכר העביר את ההזמנה לשם הקונה מול הספק' : 'המוכר העביר את הכרטיס לחשבון או לשם של הקונה' },
    { t: 'אומת', d: 'הקונה או הצוות וידאו שההזמנה רשומה על שם הקונה' },
    { t: stay ? 'צ\'ק-אין' : 'האירוע', d: stay ? 'הקונה הגיע ונכנס' : 'הקונה נכנס לאירוע' },
    { t: 'שוחרר', d: 'הכסף הועבר למוכר, פחות עמלה' },
  ];
}

export const ils = n => '₪' + Math.round(Number(n) || 0).toLocaleString('he-IL');
export const num = n => Math.round(Number(n) || 0).toLocaleString('he-IL');
const D = s => new Date(String(s).length <= 10 ? s + 'T12:00:00' : s);
const fShort = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short' });
const fLong = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fDT = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const dShort = s => s ? fShort.format(D(s)) : '';
export const dLong = s => s ? fLong.format(D(s)) : '';
export const dTime = s => s ? fDT.format(D(s)) : '';
export const nights = l => l.ends_on ? Math.max(1, Math.round((D(l.ends_on) - D(l.starts_on)) / 864e5)) : 0;
export const dateRange = l => l.ends_on && l.ends_on !== l.starts_on ? `${dShort(l.starts_on)} – ${dShort(l.ends_on)}` : dShort(l.starts_on);
export const off = l => Math.max(0, Math.round((1 - l.price / l.original_price) * 100));
export const daysUntil = s => Math.ceil((D(s) - new Date()) / 864e5);
export const ago = s => {
  const m = Math.round((Date.now() - new Date(s)) / 6e4);
  if (m < 60) return `לפני ${Math.max(1, m)} דק׳`;
  const h = Math.round(m / 60); if (h < 24) return `לפני ${h} שע׳`;
  const d = Math.round(h / 24); return d < 30 ? `לפני ${d} ימים` : `לפני ${Math.round(d / 30)} חודשים`;
};
export const memberSince = s => { const m = Math.round((Date.now() - new Date(s)) / (864e5 * 30)); return m < 1 ? 'הצטרף החודש' : `חבר ${m} חודשים`; };
export const shortRef = id => String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
export const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('');

export function orderStatus(o) {
  if (o.refunded) return { t: 'הוחזר לקונה', tone: 'bad' };
  if (o.partial_refund) return { t: 'הוכרע · החזר חלקי', tone: 'warn' };
  if (o.frozen) return { t: 'מוקפא לבדיקה', tone: 'bad' };
  if (o.step >= 4) return { t: 'הושלם', tone: 'ok' };
  return { t: 'בנאמנות', tone: 'vault' };
}

export const ACTION_HE = {
  paid: 'תשלום', transferred: 'העברה', verified: 'אימות', used: 'שימוש', released: 'שחרור כסף', refunded: 'החזר',
  partial_refund: 'החזר חלקי', dispute_opened: 'מחלוקת', dispute_response: 'תגובה', order_frozen: 'עצירה', order_unfrozen: 'שחרור עצירה',
  listing_approved: 'אישור מודעה', listing_rejected: 'דחיית מודעה', info_requested: 'בקשת מסמך', listing_removed: 'הורדת מודעה',
  user_blocked: 'חסימה', listing_promoted: 'קידום', listing_unpromoted: 'הסרת קידום', settings_changed: 'הגדרות', user_unblocked: 'הסרת חסימה', id_verified: 'אימות זהות', id_rejected: 'דחיית זהות', duplicate_document: 'מסמך כפול',
};
export const FLAG_HE = { price_above_original: 'מחיר גבוה מהמקור', duplicate_document: 'מסמך שכבר הועלה בעבר' };

export const SELLER_COLS = 'seller:profiles!listings_seller_id_fkey(id,display_name,rating_avg,rating_count,sales_count,id_status,phone_verified,created_at)';

// Israeli ID number (9 digits, Luhn-style check digit)
export function validIsraeliId(v) {
  const s = String(v || '').replace(/\D/g, '');
  if (s.length < 5 || s.length > 9) return false;
  const id = s.padStart(9, '0');
  let sum = 0;
  for (let i = 0; i < 9; i++) { let d = Number(id[i]) * ((i % 2) + 1); if (d > 9) d -= 9; sum += d; }
  return sum % 10 === 0;
}
export const needsOnboarding = p => !!p && (!p.phone_verified || ['none', 'rejected', null, undefined].includes(p.id_status));

// ---- vault deals ----
export const DEAL_TYPES = { realestate: 'נדל"ן', vehicle: 'רכב', b2b: 'חוזה בין עסקים', goods: 'יד שנייה', service: 'שירות או עבודה', deposit: 'פיקדון', loan: 'הלוואה בין אנשים', other: 'אחר' };
export const LOCK_OPTIONS = [3, 7, 14, 30, 60, 90];
export const FEE_PAYER_HE = { payer: 'המשלם', payee: 'המקבל', split: 'חצי-חצי' };
export const ROLE_HE = { payer: 'המשלם', payee: 'המקבל', third: 'צד ג׳ (מאשר)' };
export const VAULT_STATUS = {
  invited: ['ממתין להצטרפות הצד השני', 'vault'], negotiating: ['ממתין לאישור התנאים', 'vault'], awaiting_payment: ['ממתין לתשלום', 'warn'],
  locked: ['הכסף נעול בכספת', 'ok'], releasing: ['ממתין לאישור שחרור', 'warn'], released: ['שוחרר, ממתין למשיכה', 'ok'], withdrawn: ['הושלם', 'ok'],
  disputed: ['במחלוקת · הצוות בודק', 'bad'], refunded: ['הוחזר למשלם', 'bad'], cancelled: ['בוטל', 'bad'], rejected: ['נדחה', 'bad'],
};
export const PAY_METHODS = [
  ['card', 'כרטיס אשראי', true], ['bank', 'העברה בנקאית', true], ['applepay', 'Apple Pay', true], ['googlepay', 'Google Pay', true], ['bit', 'Bit', true],
  ['cash', 'מזומן בדואר', false], ['gold', 'העברת זהב', false], ['crypto', 'קריפטו', false],
];
// fee in brackets, like income tax: each rate applies only to its slice (mirrors vault_fee_total in the database)
export const FEE_TIERS = [[100000, 1], [500000, 0.9], [1000000, 0.8], [5000000, 0.7], [Infinity, 0.6]];
export function feeTotal(amount) {
  const a = Number(amount) || 0; let prev = 0, t = 0;
  for (const [max, pct] of FEE_TIERS) { if (a > prev) t += (Math.min(a, max) - prev) * pct / 100; prev = max; }
  return t;
}
export const feePct = amount => (Number(amount) > 0 ? feeTotal(amount) * 100 / Number(amount) : 1);
export const fmtPct = p => String(Math.round((Number(p) || 0) * 100) / 100);
export const FEE_TIERS_HE = '1% על ₪100,000 הראשונים, 0.9% על החלק שעד ₪500,000, 0.8% על החלק שעד מיליון, 0.7% על החלק שעד 5 מיליון, ו-0.6% על מה שמעל';
export function vaultFees(d) {
  const total = Math.round((Number(d.amount) || 0) * (Number(d.fee_pct ?? feePct(d.amount))) / 100);
  const payer = d.fee_payer === 'payer' ? total : d.fee_payer === 'payee' ? 0 : Math.ceil(total / 2);
  return { total, payer, payee: total - payer, pays: (Number(d.amount) || 0) + payer, gets: (Number(d.amount) || 0) - (total - payer) };
}
export function timeLeft(to) {
  const ms = new Date(to) - Date.now(); if (ms <= 0) return null;
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  return d > 0 ? `${d} ימים ו-${h} שעות` : h > 0 ? `${h} שעות ו-${m} דקות` : `${m} דקות`;
}
