'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb, errText, uploadDoc } from '@/lib/supabase';
import { useApp } from '@/components/App';
import { Loading, Empty } from '@/components/Bits';
import { SITE } from '@/lib/native';
import { TYPE_META, DETAIL_LABELS, STAGE_STATUS } from '@/lib/dealTypes';
import { DEAL_TYPES, FEE_PAYER_HE, ROLE_HE, VAULT_STATUS, PAY_METHODS, LOCK_OPTIONS, vaultFees, fmtPct, timeLeft, ils, dTime, dLong, initials } from '@/lib/util';

export default function Page() { return <Suspense fallback={<Loading />}><Vault /></Suspense>; }

const RAIL = [['הוגדרה', ['invited']], ['אושרה', ['negotiating']], ['שולם', ['awaiting_payment']], ['נעול', ['locked', 'releasing', 'disputed']], ['שוחרר', ['released', 'withdrawn', 'refunded']]];

function Vault() {
  const { user, toast } = useApp();
  const id = useSearchParams().get('id');
  const router = useRouter();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const [{ data: deal }, { data: parties }, { data: events }, { data: docs }] = await Promise.all([
      sb.from('vault_deals').select('*').eq('id', id).maybeSingle(),
      sb.from('vault_parties').select('*, who:profiles(display_name, avatar_url, id_status)').eq('deal_id', id).order('id'),
      sb.from('vault_events').select('*, actor:profiles(display_name)').eq('deal_id', id).order('created_at', { ascending: false }),
      sb.from('documents').select('*').eq('vault_deal_id', id).order('created_at', { ascending: false }),
    ]);
    setD(deal ? { deal, parties: parties || [], events: events || [], docs: docs || [] } : false);
  }, [id]);
  useEffect(() => { if (user) load(); }, [user, load]);
  useEffect(() => { if (user === null) router.replace(`/login/?next=${encodeURIComponent('/vault/?id=' + id)}`); }, [user, id, router]);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(t); }, []);

  if (!user || d === null) return <Loading />;
  if (d === false) return <div className="wrap" style={{ paddingTop: 40 }}><Empty>העסקה לא נמצאה, או שאין לך גישה אליה.</Empty></div>;

  const { deal, parties, events, docs } = d;
  const me = parties.find(p => p.user_id === user.id);
  const fees = vaultFees(deal);
  const [stTxt, stTone] = VAULT_STATUS[deal.status] || [deal.status, 'vault'];
  const railIdx = Math.max(0, RAIL.findIndex(([, s]) => s.includes(deal.status)));
  const open = ['invited', 'negotiating'].includes(deal.status);
  const unlocked = deal.release_at && (new Date(deal.release_at) <= new Date() || deal.early_release);
  const link = `${SITE}/join/?code=${deal.code}`;
  const linkThird = deal.third_code ? `${SITE}/join/?code=${deal.third_code}` : null;
  const ms = deal.milestones || [], staged = ms.length > 0, conds = deal.conditions || [], det = deal.details || {};
  const condsOk = conds.every(c => c.done);
  const closed = ['released', 'withdrawn', 'refunded', 'cancelled', 'rejected'].includes(deal.status);
  const feeOf = s => deal.amount ? Math.round(fees.payer * s.amount / deal.amount) : 0;
  const firstUnpaid = ms.findIndex(x => x.status === 'unpaid');

  const call = async (fn, args, ok) => {
    setBusy(true); const { error } = await sb.rpc(fn, args); setBusy(false);
    if (error) return toast(errText(error), 'bad');
    toast(ok, 'ok'); setModal(null); load();
  };
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('הועתק', 'ok'); } catch { toast(t); } };
  const share = (code, url) => {
    const text = `הוזמנת לעסקה בכספת של SafeSafe\n${deal.title} · ${ils(deal.amount)}\nקוד העסקה: ${code}\nלבדיקת התנאים ואישור: ${url}`;
    if (navigator.share) navigator.share({ title: 'SafeSafe', text, url }).catch(() => {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  };
  const addReceipt = async e => {
    const file = e.target.files?.[0]; if (!file) return;
    try { await uploadDoc(file, { kind: 'receipt', vault_deal_id: deal.id }); toast('הקבלה צורפה', 'ok'); load(); } catch (er) { toast(errText(er), 'bad'); }
    e.target.value = '';
  };
  const openDoc = async p => { const { data, error } = await sb.storage.from('documents').createSignedUrl(p, 120); if (!error) window.open(data.signedUrl, '_blank', 'noopener'); };

  return (
    <div className="wrap vd">
      <div className="vd-head">
        <div>
          <span className="kicker">{DEAL_TYPES[deal.deal_type]} · {deal.vault_no ? <>חשבון כספת <b dir="ltr">{deal.vault_no}</b></> : 'טרם נפתח חשבון כספת'}</span>
          <h1>{deal.title}</h1>
          <span className={`chip ${stTone}`}>{stTxt}</span>{deal.item_id && <Link href={`/market/item/?id=${deal.item_id}`} className="link" style={{ marginInlineStart: 10 }}>למודעה</Link>}
        </div>
        <div className="vd-bal">
          <small>{['locked', 'releasing', 'disputed', 'released'].includes(deal.status) ? 'יתרה בכספת' : 'סכום העסקה'}</small>
          <b className="num">{ils(staged && ['locked', 'releasing', 'disputed'].includes(deal.status) ? ms.filter(x => ['locked', 'delivered'].includes(x.status)).reduce((t, x) => t + x.amount, 0) : deal.amount)}</b>
          {staged && <small>מתוך {ils(deal.amount)} · {ms.filter(x => x.status === 'released').length} מתוך {ms.length} שלבים שוחררו</small>}
          {deal.status === 'locked' && !staged && <small>{timeLeft(deal.release_at) ? <>נפתחת בעוד <b>{timeLeft(deal.release_at)}</b></> : <b>תקופת הנעילה הסתיימה</b>}</small>}
        </div>
      </div>

      <ol className="vd-rail">{RAIL.map(([t], i) => <li key={t} className={i < railIdx ? 'done' : i === railIdx ? 'on' : ''}><span>{i < railIdx ? '✓' : i + 1}</span>{t}</li>)}</ol>

      <div className="vd-grid">
        <div className="vd-main">
          {/* invite */}
          {open && (
            <section className="vd-card vd-invite">
              <h2>הזמנת הצד השני</h2>
              <p className="muted">שלחו את הקוד או הקישור. אחרי ההרשמה, הקישור נפתח על הגדרות העסקה, והצד השני מאשר, דוחה או מציע שינוי.</p>
              <button className="btn vault lg" onClick={() => share(deal.code, link)}>שליחה בוואטסאפ</button>
              <p className="vd-links">קוד: <b dir="ltr" className="num">{deal.code}</b> · <button className="link" onClick={() => copy(deal.code)}>העתקת קוד</button> · <button className="link" onClick={() => copy(link)}>העתקת קישור</button></p>
              {linkThird && <div className="vd-third"><b>קוד לצד ג׳{deal.third_name ? ` (${deal.third_name})` : ''}:</b> <span dir="ltr" className="num">{deal.third_code}</span> <button className="link" onClick={() => share(deal.third_code, linkThird)}>שיתוף</button></div>}
            </section>
          )}

          {/* actions by status */}
          {me && open && me.approved_version !== deal.version && (
            <section className="vd-card vd-act">
              <h2>{deal.version > 1 ? `הוצעו תנאים מעודכנים (גרסה ${deal.version})` : 'עברו על התנאים ואשרו'}</h2>
              <div className="actions">
                <button className="btn vault lg" disabled={busy} onClick={() => call('vault_respond', { p_deal: deal.id, p_action: 'approve' }, 'אישרת את התנאים')}>אישור העסקה</button>
              </div>
              <p className="vd-links">{me.role !== 'third' && <><button className="link" onClick={() => setModal('edit')}>הצעת שינוי</button> · </>}<button className="link danger" onClick={() => confirm('לדחות את העסקה?') && call('vault_respond', { p_deal: deal.id, p_action: 'reject' }, 'העסקה נדחתה')}>דחיית העסקה</button></p>
            </section>
          )}
          {me && open && me.approved_version === deal.version && <div className="banner ok"><span>אישרת את התנאים. ממתינים ל{parties.filter(p => p.approved_version !== deal.version).map(p => ROLE_HE[p.role]).join(' ול')}.</span></div>}

          {deal.status === 'awaiting_payment' && !staged && (
            me?.role === 'payer'
              ? <section className="vd-card vd-act"><h2>הפקדה לכספת</h2><p className="muted">נפתח חשבון כספת <b dir="ltr">{deal.vault_no}</b>. להפקדה: <b className="num">{ils(fees.pays)}</b>{fees.payer ? ` (כולל עמלה ${ils(fees.payer)})` : ''}.</p><button className="btn vault lg" onClick={() => setModal('pay')}>תשלום והפקדה</button></section>
              : <div className="banner"><span>נפתח חשבון כספת <b dir="ltr">{deal.vault_no}</b>. ממתינים שהמשלם יפקיד <b className="num">{ils(fees.pays)}</b>.</span></div>
          )}

          {staged && (
            <section className="vd-card vd-stages">
              <h2>{deal.deal_type === 'b2b' ? 'אבני דרך לתשלום' : 'תשלום בשלבים'}</h2>
              <p className="muted" style={{ margin: '0 0 6px' }}>כל שלב מופקד לכספת בנפרד, ומשתחרר כשהמשלם מאשר{deal.has_third ? ' יחד עם צד ג׳' : ''}.</p>
              {ms.map((s, i) => {
                const [t, tone] = STAGE_STATUS[s.status] || [s.status, ''];
                const live = ['awaiting_payment', 'locked', 'releasing'].includes(deal.status);
                const canFund = me?.role === 'payer' && s.status === 'unpaid' && i === firstUnpaid && live;
                const canDeliver = me?.role === 'payee' && s.status === 'locked' && ['locked', 'releasing'].includes(deal.status);
                const canRelease = me && ['payer', 'third'].includes(me.role) && ['locked', 'delivered'].includes(s.status) && !(s.ok || []).includes(me.role) && ['locked', 'releasing'].includes(deal.status);
                return (
                  <div className={`vd-stage ${s.status}`} key={i}>
                    <div className="vd-stage-h"><b>{i + 1}. {s.t}</b><b className="num">{ils(s.amount)}</b></div>
                    <div className="vd-stage-m"><span className={`chip ${tone}`}>{t}</span>{(s.ok || []).length > 0 && s.status !== 'released' && <small>אישרו: {s.ok.map(r => ROLE_HE[r]).join(', ')}</small>}</div>
                    {(canFund || canDeliver || canRelease) && <div className="actions">
                      {canFund && <button className="btn vault" onClick={() => setModal(`stage-${i}`)}>הפקדת השלב · {ils(s.amount + feeOf(s))}</button>}
                      {canDeliver && <button className="btn ghost" disabled={busy} onClick={() => confirm('לסמן שהשלב הזה נמסר?') && call('vault_stage', { p_deal: deal.id, p_idx: i, p_action: 'deliver' }, 'סומן שהשלב נמסר')}>סימנתי שמסרתי</button>}
                      {canRelease && <button className="btn vault" disabled={busy} onClick={() => confirm(`לשחרר ${ils(s.amount)} למקבל?`) && call('vault_stage', { p_deal: deal.id, p_idx: i, p_action: 'release' }, 'אישרת את שחרור השלב')}>אישור שחרור השלב</button>}
                    </div>}
                  </div>
                );
              })}
              {me && ['locked', 'releasing'].includes(deal.status) && <p className="vd-links"><button className="link danger" onClick={() => setModal('dispute')}>יש בעיה? פתיחת מחלוקת</button></p>}
            </section>
          )}

          {!staged && conds.length > 0 && (
            <section className="vd-card vd-conds">
              <h2>הכסף משתחרר רק אחרי</h2>
              {conds.map((c, i) => (
                <label key={i} className={`vd-cond${c.done ? ' done' : ''}`}>
                  <input type="checkbox" checked={!!c.done} disabled={!me || closed || busy} onChange={e => call('vault_condition', { p_deal: deal.id, p_idx: i, p_done: e.target.checked }, e.target.checked ? 'סומן שהתנאי התקיים' : 'הסימון בוטל')} />
                  <span>{c.t}{c.done && c.by && <small> · סימן: {ROLE_HE[c.by]}</small>}</span>
                </label>
              ))}
              {!condsOk && !closed && <small className="muted">כל צד יכול לסמן תנאי כשהוא מתקיים. אי אפשר לשחרר את הכסף לפני שכולם מסומנים.</small>}
            </section>
          )}

          {['locked', 'releasing'].includes(deal.status) && !staged && (
            <section className="vd-card vd-locked">
              <div className="vd-lock-ico" aria-hidden="true">🔒</div>
              <h2>הכסף נעול בכספת</h2>
              <p className="muted">אף אחד לא יכול לגעת בכסף{deal.early_release ? ', אלא אם כל הצדדים מאשרים שחרור מוקדם.' : ' עד סוף התקופה.'} {deal.release_at && <>מועד פתיחה: <b>{dLong(deal.release_at)}</b>.</>}</p>
              <div className="vd-approvals">{parties.map(p => <span key={p.id} className={p.release_ok ? 'ok' : ''}>{p.release_ok ? '✓' : '○'} {ROLE_HE[p.role]}</span>)}</div>
              <div className="actions">
                {me && !me.release_ok && <button className="btn vault lg" disabled={busy || !unlocked || !condsOk} onClick={() => confirm('לאשר שחרור הכסף למקבל?') && call('vault_release', { p_deal: deal.id }, 'אישרת שחרור')}>{!unlocked ? `נפתח בעוד ${timeLeft(deal.release_at)}` : !condsOk ? 'קודם מסמנים את כל התנאים' : 'אישור שחרור הכסף'}</button>}
              </div>
              {me && <p className="vd-links"><button className="link danger" onClick={() => setModal('dispute')}>יש בעיה? פתיחת מחלוקת</button></p>}
            </section>
          )}

          {deal.status === 'disputed' && <div className="banner bad"><span><b>נפתחה מחלוקת.</b> הכסף מוקפא בכספת עד שהצוות יכריע. צרפו קבלות ומסמכים שיעזרו להחליט.</span></div>}
          {deal.status === 'released' && (me?.role === 'payee'
            ? <section className="vd-card vd-act"><h2>הכסף שוחרר אליך</h2><p className="muted">אפשר למשוך <b className="num">{ils(fees.gets)}</b>.</p><button className="btn vault lg" onClick={() => setModal('withdraw')}>משיכת הכסף</button></section>
            : <div className="banner ok"><span>הכסף שוחרר למקבל.</span></div>)}
          {deal.status === 'withdrawn' && <div className="banner ok"><span><b>העסקה הושלמה.</b> המקבל משך את הכסף{deal.withdraw_method ? ` (${{ bank: 'העברה בנקאית', bit: 'Bit', card: 'זיכוי לכרטיס' }[deal.withdraw_method] || deal.withdraw_method})` : ''}.</span></div>}
          {deal.resolution && <div className="banner"><span><b>הכרעת הצוות:</b> {deal.resolution}</span></div>}

          {/* terms */}
          <details className="vd-card vd-fold">
            <summary><b>פרטי העסקה {deal.version > 1 && <small className="muted">· גרסה {deal.version}</small>}</b><small>{staged ? `${ms.length} שלבים` : `${deal.lock_days} ימים בכספת`} · עמלה: {FEE_PAYER_HE[deal.fee_payer]}</small></summary>
            <dl className="vd-terms">
              <div><dt>{deal.deal_type === 'realestate' ? 'הנכס' : deal.deal_type === 'vehicle' ? 'הרכב' : 'על מה'}</dt><dd>{deal.title}</dd></div>
              {Object.entries(det).map(([k, v]) => <div key={k}><dt>{DETAIL_LABELS[k] || k}</dt><dd dir={k === 'plate' || k.endsWith('_id') ? 'ltr' : undefined}>{String(v)}</dd></div>)}
              {deal.purpose && <div className="wide"><dt>מטרה ופרטים</dt><dd>{deal.purpose}</dd></div>}
              <div><dt>סכום</dt><dd className="num">{ils(deal.amount)}</dd></div>
              {staged ? <div><dt>תשלום</dt><dd>{ms.length} שלבים</dd></div> : <div><dt>זמן בכספת</dt><dd>{deal.lock_days} ימים</dd></div>}
              <div><dt>עמלה ({fmtPct(deal.fee_pct)}%)</dt><dd>{ils(fees.total)} · משלם: {FEE_PAYER_HE[deal.fee_payer]}</dd></div>
              <div><dt>המשלם מפקיד</dt><dd className="num">{ils(fees.pays)}</dd></div>
              <div><dt>המקבל מקבל</dt><dd className="num">{ils(fees.gets)}</dd></div>
              {!staged && <div><dt>שחרור מוקדם</dt><dd>{deal.early_release ? 'מותר אם כולם מאשרים' : 'לא, נעול עד סוף התקופה'}</dd></div>}
              {deal.funded_at && <div><dt>הופקד</dt><dd>{dTime(deal.funded_at)}</dd></div>}
            </dl>
            {open && deal.created_by === user.id && <button className="link danger" style={{ marginTop: 10 }} onClick={() => confirm('לבטל את העסקה?') && call('vault_cancel', { p_deal: deal.id }, 'העסקה בוטלה')}>ביטול העסקה</button>}
          </details>

          {/* receipts */}
          <details className="vd-card vd-fold">
            <summary><b>קבלות ומסמכים</b><small>{docs.length ? `${docs.length} קבצים` : 'אין עדיין'}</small></summary>
            {docs.length ? <div className="actions">{docs.map(x => <button key={x.id} className="btn ghost sm" onClick={() => openDoc(x.path)}>📎 {x.file_name || 'מסמך'}</button>)}</div> : <p className="muted">עוד לא צורפו קבלות.</p>}
            {me && !['withdrawn', 'cancelled', 'rejected', 'refunded'].includes(deal.status) && <label className="btn ghost" style={{ marginTop: 10, cursor: 'pointer' }}>+ צירוף קבלה<input type="file" accept="image/*,.pdf" onChange={addReceipt} hidden /></label>}
          </details>
        </div>

        <aside className="vd-side">
          <details className="vd-card vd-fold">
            <summary><b>משתתפים</b><small>{parties.map(p => `${p.who?.display_name || 'ממתין'} (${ROLE_HE[p.role]})`).join(' · ')}</small></summary>
            {parties.map(p => (
              <div className="vd-party" key={p.id}>
                <span className="avatar">{p.who?.avatar_url ? <img src={p.who.avatar_url} alt="" /> : initials(p.who?.display_name || '?')}</span>
                <div><b>{p.who?.display_name || 'ממתין להצטרפות'}{p.user_id === user.id ? ' (את/ה)' : ''}</b><small>{ROLE_HE[p.role]}{p.who?.id_status === 'verified' ? ' · מאומת ✓' : ''}</small></div>
                <span className={`chip ${p.approved_version === deal.version ? 'ok' : ''}`}>{p.approved_version === deal.version ? 'אישר' : p.user_id ? 'ממתין' : 'לא הצטרף'}</span>
              </div>
            ))}
          </details>
          <details className="vd-card vd-fold">
            <summary><b>היסטוריה</b><small>{events.length} פעולות</small></summary>
            <ul className="vd-log">{events.map(e => <li key={e.id}><b>{e.detail}</b><small>{e.actor?.display_name ? `${e.actor.display_name} · ` : ''}{dTime(e.created_at)}</small></li>)}</ul>
          </details>
        </aside>
      </div>

      {modal === 'pay' && <PayModal amount={fees.pays} busy={busy} onClose={() => setModal(null)} onPay={m => call('vault_fund', { p_deal: deal.id, p_method: m }, 'הכסף הופקד ונעול בכספת')} />}
      {modal?.startsWith?.('stage-') && (() => { const i = +modal.slice(6), s = ms[i]; return s ? <PayModal amount={s.amount + feeOf(s)} title={`הפקדת שלב ${i + 1}: ${s.t}`} busy={busy} onClose={() => setModal(null)} onPay={m => call('vault_stage', { p_deal: deal.id, p_idx: i, p_action: 'fund', p_method: m }, 'השלב הופקד וננעל בכספת')} /> : null; })()}
      {modal === 'edit' && <EditModal deal={deal} busy={busy} onClose={() => setModal(null)} onSave={ch => call('vault_respond', { p_deal: deal.id, p_action: 'update', p_changes: ch }, 'השינוי נשלח לאישור')} />}
      {modal === 'dispute' && <TextModal title="פתיחת מחלוקת" label="מה הבעיה?" cta="פתיחת מחלוקת" busy={busy} onClose={() => setModal(null)} onSend={t => call('vault_dispute', { p_deal: deal.id, p_reason: t }, 'המחלוקת נפתחה')} />}
      {modal === 'withdraw' && <WithdrawModal amount={fees.gets} busy={busy} onClose={() => setModal(null)} onSend={m => call('vault_withdraw', { p_deal: deal.id, p_method: m }, 'בקשת המשיכה נשלחה')} />}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return <div className="modal-bg" onClick={onClose}><div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="link" onClick={onClose} aria-label="סגירה">✕</button></div>{children}</div></div>;
}

function PayModal({ amount, title, busy, onClose, onPay }) {
  const [m, setM] = useState('card');
  return (
    <Modal title={title || 'תשלום והפקדה לכספת'} onClose={onClose}>
      <p className="muted">סכום להפקדה: <b className="num">{ils(amount)}</b></p>
      <div className="pay-grid">{PAY_METHODS.map(([k, t, live]) => (
        <button key={k} type="button" className="pay-opt" aria-pressed={m === k} disabled={!live} onClick={() => setM(k)}>{t}{!live && <small>בקרוב</small>}</button>
      ))}</div>
      <p className="muted" style={{ fontSize: 13 }}>גרסת הדגמה: התשלום מדומה. בגרסה החיה הכסף יוחזק אצל חברת סליקה מורשית.</p>
      <button className="btn vault lg block" disabled={busy} onClick={() => onPay(m)}>{busy ? 'מפקיד…' : `הפקדה של ${ils(amount)}`}</button>
    </Modal>
  );
}

function EditModal({ deal, busy, onClose, onSave }) {
  const [f, setF] = useState({ title: deal.title, purpose: deal.purpose || '', amount: deal.amount, lock_days: deal.lock_days, fee_payer: deal.fee_payer, early_release: deal.early_release });
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <Modal title="הצעת שינוי בתנאים" onClose={onClose}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="field"><label>על מה העסקה</label><input value={f.title} onChange={set('title')} /></div>
        <div className="field"><label>פרטים</label><textarea rows={3} value={f.purpose} onChange={set('purpose')} /></div>
        {!(deal.milestones || []).length && <div className="row2">
          <div className="field"><label>סכום (₪)</label><input type="number" value={f.amount} onChange={set('amount')} /></div>
          <div className="field"><label>ימים בכספת</label><select value={f.lock_days} onChange={set('lock_days')}>{[...new Set([...LOCK_OPTIONS, deal.lock_days])].sort((a, b) => a - b).map(x => <option key={x} value={x}>{x} ימים</option>)}</select></div>
        </div>}
        <div className="field"><label>מי משלם עמלה</label><select value={f.fee_payer} onChange={set('fee_payer')}>{Object.entries(FEE_PAYER_HE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <label className="chk"><input type="checkbox" checked={f.early_release} onChange={set('early_release')} /><span>מותר לשחרר לפני סוף התקופה</span></label>
        <button className="btn vault lg block" disabled={busy} onClick={() => onSave({ ...f, amount: +f.amount, lock_days: +f.lock_days })}>שליחת ההצעה</button>
      </div>
    </Modal>
  );
}

function TextModal({ title, label, cta, busy, onClose, onSend }) {
  const [t, setT] = useState('');
  return <Modal title={title} onClose={onClose}><div className="field"><label>{label}</label><textarea rows={4} value={t} onChange={e => setT(e.target.value)} /></div><button className="btn vault lg block" disabled={busy || t.trim().length < 5} onClick={() => onSend(t.trim())}>{cta}</button></Modal>;
}

function WithdrawModal({ amount, busy, onClose, onSend }) {
  const [m, setM] = useState('bank');
  return (
    <Modal title="משיכת הכסף" onClose={onClose}>
      <p className="muted">סכום למשיכה: <b className="num">{ils(amount)}</b></p>
      <div className="pay-grid">{[['bank', 'העברה לחשבון הבנק שלי'], ['bit', 'Bit'], ['card', 'זיכוי לכרטיס אשראי']].map(([k, t]) => <button key={k} type="button" className="pay-opt" aria-pressed={m === k} onClick={() => setM(k)}>{t}</button>)}</div>
      <p className="muted" style={{ fontSize: 13 }}>הכסף יועבר רק לחשבון על שמך. גרסת הדגמה: המשיכה מדומה.</p>
      <button className="btn vault lg block" disabled={busy} onClick={() => onSend(m)}>משיכה</button>
    </Modal>
  );
}
