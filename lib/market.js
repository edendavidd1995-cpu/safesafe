import { SUPABASE_URL } from '@/lib/supabase';

// Marketplace categories: what to ask the seller, and which proofs make sense.
// f = [key, label, type, options?]  type: text | number | date | select
export const MCATS = {
  vacation: {
    he: 'חופשות ומלונות', one: 'חופשה', h: 190, icon: 'plane',
    fields: [['destination', 'יעד', 'text'], ['hotel', 'מלון / מקום אירוח', 'text'], ['check_in', 'תאריך הגעה', 'date'], ['check_out', 'תאריך עזיבה', 'date'],
      ['guests', 'מספר אורחים', 'number'], ['board', 'בסיס אירוח', 'select', ['לינה בלבד', 'ארוחת בוקר', 'חצי פנסיון', 'הכול כלול']],
      ['flights', 'טיסות', 'select', ['כולל טיסות', 'בלי טיסות']], ['name_change', 'העברה לשם אחר', 'select', ['שינוי שם חינם', 'שינוי שם בתשלום', 'צריך לבדוק מול הספק']],
      ['booked_via', 'הוזמן דרך', 'text', null, 'Booking, סוכן נסיעות, ישירות מהמלון...']],
    proofs: ['אישור הזמנה', 'קבלה על התשלום', 'מדיניות ביטול / שינוי שם'], needProof: true, condition: false, delivery: ['transfer'], needOriginal: true,
  },
  tickets: {
    he: 'כרטיסים והופעות', one: 'כרטיס', h: 330, icon: 'ticket',
    fields: [['event', 'אירוע', 'text'], ['venue', 'מקום', 'text'], ['date', 'תאריך', 'date'], ['time', 'שעה', 'text'], ['section', 'אזור / שורה / כיסא', 'text'],
      ['quantity', 'כמות כרטיסים', 'number'], ['ticket_type', 'סוג כרטיס', 'select', ['דיגיטלי באפליקציה', 'קובץ PDF', 'כרטיס מודפס']]],
    proofs: ['הכרטיס עצמו', 'קבלה על הרכישה'], needProof: true, condition: false, delivery: ['transfer'], needOriginal: true, maxOriginal: true,
  },
  phones: {
    he: 'טלפונים', one: 'טלפון', h: 220, icon: 'phone',
    fields: [['brand', 'יצרן', 'text'], ['model', 'דגם', 'text'], ['storage', 'נפח אחסון', 'text', null, 'למשל 256GB'], ['battery', 'בריאות סוללה (%)', 'number'],
      ['color', 'צבע', 'text'], ['warranty_until', 'אחריות עד', 'date']],
    proofs: ['קבלה או חשבונית', 'תעודת אחריות', 'צילום מסך של הגדרות המכשיר'], condition: true, delivery: ['pickup', 'shipping'],
  },
  electronics: {
    he: 'מחשבים ואלקטרוניקה', one: 'מוצר', h: 250, icon: 'laptop',
    fields: [['brand', 'יצרן', 'text'], ['model', 'דגם', 'text'], ['year', 'שנת קנייה', 'number'], ['warranty_until', 'אחריות עד', 'date']],
    proofs: ['קבלה או חשבונית', 'תעודת אחריות'], condition: true, delivery: ['pickup', 'shipping'],
  },
  vehicles: {
    he: 'רכב ודו-גלגלי', one: 'רכב', h: 12, icon: 'car',
    fields: [['maker', 'יצרן', 'text'], ['model', 'דגם', 'text'], ['year', 'שנתון', 'number'], ['km', 'קילומטראז׳', 'number'], ['hand', 'יד', 'number'], ['test_until', 'טסט עד', 'date']],
    proofs: ['רישיון רכב', 'דוח בדיקה במכון', 'היסטוריית טיפולים'], condition: true, delivery: ['pickup'],
  },
  home: {
    he: 'בית וריהוט', one: 'פריט לבית', h: 32, icon: 'sofa',
    fields: [['brand', 'יצרן / חנות', 'text'], ['dimensions', 'מידות', 'text', null, 'רוחב × עומק × גובה'], ['material', 'חומר', 'text']],
    proofs: ['קבלה או חשבונית'], condition: true, delivery: ['pickup', 'shipping'],
  },
  fashion: {
    he: 'אופנה', one: 'פריט אופנה', h: 300, icon: 'shirt',
    fields: [['brand', 'מותג', 'text'], ['size', 'מידה', 'text'], ['color', 'צבע', 'text']],
    proofs: ['קבלה או חשבונית', 'תעודת מקוריות'], condition: true, delivery: ['pickup', 'shipping'],
  },
  kids: {
    he: 'ילדים ותינוקות', one: 'פריט לילדים', h: 48, icon: 'baby',
    fields: [['brand', 'יצרן', 'text'], ['age', 'מתאים לגיל', 'text']],
    proofs: ['קבלה או חשבונית'], condition: true, delivery: ['pickup', 'shipping'],
  },
  sport: {
    he: 'ספורט ואופניים', one: 'ציוד ספורט', h: 140, icon: 'bike',
    fields: [['brand', 'יצרן', 'text'], ['model', 'דגם', 'text'], ['size', 'מידה', 'text']],
    proofs: ['קבלה או חשבונית', 'תעודת אחריות'], condition: true, delivery: ['pickup', 'shipping'],
  },
  other: {
    he: 'אחר', one: 'פריט', h: 160, icon: 'box',
    fields: [['brand', 'יצרן / מותג', 'text']],
    proofs: ['קבלה או חשבונית', 'תעודת אחריות', 'מסמך אחר'], condition: true, delivery: ['pickup', 'shipping'],
  },
};

export const CONDITION_HE = { new: 'חדש באריזה', like_new: 'כמו חדש', good: 'במצב טוב', fair: 'יש סימני שימוש' };
export const DELIVERY_HE = { pickup: 'איסוף עצמי', shipping: 'משלוח', transfer: 'העברה לשם הקונה' };
export const ITEM_STATUS = {
  pending: ['בבדיקה', 'warn'], active: ['באוויר', 'ok'], reserved: ['הכסף בכספת', 'vault'], sold: ['נמכר', ''],
  rejected: ['צריך תיקון', 'bad'], removed: ['הורד', ''],
};

export const photoUrl = p => (!p ? '' : /^https?:/.test(p) ? p : `${SUPABASE_URL}/storage/v1/object/public/item-photos/${p}`);
export const saving = it => (it.original_price && it.original_price > it.price ? Math.round((1 - it.price / it.original_price) * 100) : 0);
export const fmtDate = s => { if (!s) return ''; const [y, m, d] = String(s).split('-'); return d ? `${d}.${m}.${y}` : s; };
export const fieldValue = ([, , type], v) => (v === undefined || v === null || v === '' ? null : type === 'date' ? fmtDate(v) : String(v));

const P = {
  plane: '<path d="M21 15.5l-8-4.7V4.6a1.6 1.6 0 0 0-3.2 0v6.2l-7.8 4.7v1.8l7.8-2.4v4.3l-2 1.5v1.3l3.6-1 3.6 1v-1.3l-2-1.5v-4.3l8 2.4z"/>',
  ticket: '<path d="M3 8.5a2 2 0 0 0 0 4V16h18v-3.5a2 2 0 0 1 0-4V5H3z" transform="translate(0 1.5)"/><path d="M14 6.5v11" stroke-dasharray="2 2"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2 19h20"/>',
  car: '<path d="M4 15l1.6-5A2 2 0 0 1 7.5 8.6h9a2 2 0 0 1 1.9 1.4L20 15v3h-2.5M4 15v3h2.5M4 15h16"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/>',
  sofa: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/><path d="M5 17v2M19 17v2"/>',
  shirt: '<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  baby: '<circle cx="12" cy="8" r="4.5"/><path d="M10.3 8h.01M13.7 8h.01M10.5 10c.8.6 2.2.6 3 0"/><path d="M6 21c.8-3.6 3.2-5.5 6-5.5s5.2 1.9 6 5.5"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l2 7h-6M14 6h2.5"/>',
  box: '<path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9"/>',
  all: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
};
export const catIcon = k => P[k] || P.box;

export const ITEM_LIST = 'id,title,price,original_price,city,category,photos,status,proof_ok,created_at,seller:profiles!items_seller_id_fkey(display_name,id_status)';
