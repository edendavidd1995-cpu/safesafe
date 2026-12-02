const T = 'הוזמנת לעסקה בכספת · SafeSafe';
const D = 'פותחים את הקישור, בודקים את התנאים ומאשרים. הכסף נעול בכספת עד שכל הצדדים מאשרים.';
export const metadata = {
  title: T, description: D,
  openGraph: { type: 'website', locale: 'he_IL', siteName: 'SafeSafe', title: T, description: D, images: [{ url: '/og-join.png', width: 1200, height: 630, alt: 'הוזמנת לעסקה בכספת של SafeSafe' }] },
  twitter: { card: 'summary_large_image', title: T, description: D, images: ['/og-join.png'] },
};
export default function JoinLayout({ children }) { return children; }
