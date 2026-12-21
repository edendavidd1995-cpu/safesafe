// Deal kinds for the trust ("כספי נאמנות") flow: what each kind asks for and how its money is released.
export const TYPE_META = {
  realestate: { he: 'נדל"ן', sub: 'דירות, מגרשים, שכירות', icon: 'house', staged: true },
  vehicle: { he: 'רכב', sub: 'קנייה ומכירה בין אנשים', icon: 'car' },
  b2b: { he: 'חוזה בין עסקים', sub: 'תשלום לפי אבני דרך', icon: 'brief', staged: true },
  goods: { he: 'יד שנייה', sub: 'טלפונים, ריהוט, כרטיסים', icon: 'bag' },
  service: { he: 'שירות או עבודה', sub: 'שיפוץ, פרילנס, הובלה', icon: 'tool' },
  deposit: { he: 'פיקדון', sub: 'שכירות, ציוד, ערבות', icon: 'coin' },
  loan: { he: 'הלוואה בין אנשים', sub: 'מחזירים לפי מה שסוכם', icon: 'hand' },
  other: { he: 'אחר', sub: 'כל עסקה אחרת', icon: 'dots' },
};
export const HOME_TYPES = ['realestate', 'vehicle', 'b2b', 'goods', 'service', 'deposit'];
export const PICK_TYPES = ['realestate', 'vehicle', 'b2b', 'goods', 'service', 'deposit', 'loan', 'other'];

// type-specific fields: [key, label, kind, options/placeholder]
export const DETAIL_FIELDS = {
  realestate: [['kind', 'סוג הנכס', 'select', ['דירה', 'בית פרטי', 'מגרש', 'משרד או חנות', 'שכירות']], ['block', 'גוש וחלקה (לא חובה)', 'text', 'למשל: 10820/45']],
  vehicle: [['year', 'שנת ייצור', 'num', '2021'], ['plate', 'מספר רישוי', 'text', '12-345-67'], ['km', 'קילומטראז׳', 'num', '54000'], ['hand', 'יד', 'num', '2']],
  b2b: [['payer_co', 'שם החברה המשלמת', 'text', 'למשל: דליברי בע"מ'], ['payer_id', 'ח.פ. של המשלמת', 'text', ''], ['payee_co', 'שם החברה המקבלת', 'text', 'למשל: קוד-פלוס בע"מ'], ['payee_id', 'ח.פ. של המקבלת', 'text', '']],
};
export const DETAIL_LABELS = { kind: 'סוג הנכס', block: 'גוש וחלקה', year: 'שנת ייצור', plate: 'מספר רישוי', km: 'קילומטראז׳', hand: 'יד', payer_co: 'החברה המשלמת', payer_id: 'ח.פ. משלמת', payee_co: 'החברה המקבלת', payee_id: 'ח.פ. מקבלת' };

export const TITLE_LABEL = { realestate: ['כתובת הנכס', 'למשל: רחוב הרצל 12, חיפה, דירה 7'], vehicle: ['דגם הרכב', 'למשל: טויוטה קורולה'], b2b: ['על מה החוזה?', 'למשל: פיתוח אפליקציה למשלוחים'] };
export const DEFAULT_STAGES = {
  realestate: [['מקדמה בחתימה', 10], ['תשלום שני', 40], ['יתרה במסירת המפתח', 50]],
  b2b: [['אבן דרך 1', 30], ['אבן דרך 2', 40], ['מסירה סופית', 30]],
};
export const DEFAULT_CONDITIONS = { vehicle: ['בדיקה במכון רישוי', 'העברת בעלות במשרד הרישוי', 'קבלת הרכב והמפתחות'] };
export const STAGE_STATUS = { unpaid: ['ממתין להפקדה', 'warn'], locked: ['נעול בכספת', 'vault'], delivered: ['נמסר, ממתין לאישור', 'warn'], released: ['שוחרר למקבל ✓', 'ok'] };

// split a total by percentages; the last stage takes the rounding remainder
export function splitStages(total, rows) {
  const t = Number(total) || 0; let used = 0;
  return rows.map((r, i) => { const a = i === rows.length - 1 ? t - used : Math.round(t * (Number(r.pct) || 0) / 100); used += a; return { t: r.t, amount: a }; });
}
