-- Trust deal types: real estate, vehicle, business contracts.
-- details (type fields), conditions (release checklist), milestones (staged funding + release).
alter table vault_deals drop constraint if exists vault_deals_deal_type_check;
alter table vault_deals add constraint vault_deals_deal_type_check check (deal_type = any (array['goods','service','deposit','loan','other','realestate','vehicle','b2b']));
alter table vault_deals drop constraint if exists vault_deals_amount_check;
alter table vault_deals add constraint vault_deals_amount_check check (amount >= 50 and amount <= 50000000);
alter table vault_deals add column if not exists details jsonb not null default '{}'::jsonb;
alter table vault_deals add column if not exists conditions jsonb not null default '[]'::jsonb;
alter table vault_deals add column if not exists milestones jsonb not null default '[]'::jsonb;

create or replace function public.vault_create(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals; my_role text := coalesce(p->>'my_role','payer'); other text;
  ms jsonb := '[]'::jsonb; cs jsonb := '[]'::jsonb; m jsonb; c jsonb; tot bigint := 0; amt int := (p->>'amount')::int;
begin
  if auth.uid() is null then raise exception 'צריך להתחבר'; end if;
  if not exists(select 1 from profiles where id = auth.uid() and phone_verified and id_status in ('pending','verified')) then
    raise exception 'צריך להשלים אימות טלפון ותעודת זהות לפני פתיחת עסקה';
  end if;
  if my_role not in ('payer','payee') then raise exception 'תפקיד לא תקין'; end if;
  other := case when my_role = 'payer' then 'payee' else 'payer' end;
  if jsonb_typeof(p->'milestones') = 'array' and jsonb_array_length(p->'milestones') > 0 then
    if jsonb_array_length(p->'milestones') > 12 then raise exception 'עד 12 שלבים'; end if;
    for m in select * from jsonb_array_elements(p->'milestones') loop
      if length(trim(coalesce(m->>'t',''))) < 2 then raise exception 'לכל שלב צריך שם'; end if;
      if coalesce((m->>'amount')::int,0) < 1 then raise exception 'לכל שלב צריך סכום'; end if;
      tot := tot + (m->>'amount')::int;
      ms := ms || jsonb_build_array(jsonb_build_object('t', left(trim(m->>'t'),80), 'amount', (m->>'amount')::int, 'status', 'unpaid', 'ok', '[]'::jsonb));
    end loop;
    if tot <> amt then raise exception 'סכום השלבים (%) לא שווה לסכום העסקה (%)', tot, amt; end if;
  end if;
  if jsonb_typeof(p->'conditions') = 'array' then
    for c in select * from jsonb_array_elements(p->'conditions') loop
      if length(trim(coalesce(c #>> '{}',''))) >= 2 then cs := cs || jsonb_build_array(jsonb_build_object('t', left(trim(c #>> '{}'),100), 'done', false)); end if;
    end loop;
    if jsonb_array_length(cs) > 10 then raise exception 'עד 10 תנאים'; end if;
  end if;
  insert into vault_deals(code, third_code, created_by, deal_type, title, purpose, amount, lock_days, early_release, fee_payer, has_third, third_name, details, conditions, milestones)
  values (vault_gen_code(), case when coalesce((p->>'has_third')::boolean,false) then vault_gen_code() end, auth.uid(),
    coalesce(p->>'deal_type','goods'), trim(p->>'title'), nullif(trim(p->>'purpose'),''), amt, (p->>'lock_days')::int,
    coalesce((p->>'early_release')::boolean,false), coalesce(p->>'fee_payer','split'), coalesce((p->>'has_third')::boolean,false), nullif(trim(p->>'third_name'),''),
    case when jsonb_typeof(p->'details') = 'object' then p->'details' else '{}'::jsonb end, cs, ms)
  returning * into d;
  insert into vault_parties(deal_id, role, user_id, approved_version, joined_at) values (d.id, my_role, auth.uid(), 1, now());
  insert into vault_parties(deal_id, role) values (d.id, other);
  if d.has_third then insert into vault_parties(deal_id, role) values (d.id, 'third'); end if;
  perform vault_log(d.id, 'created', 'העסקה נוצרה');
  return jsonb_build_object('id', d.id, 'code', d.code, 'third_code', d.third_code);
end $function$;

-- single-payment funding: not for staged deals
create or replace function public.vault_fund(p_deal uuid, p_method text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals;
begin
  select * into d from vault_deals where id = p_deal for update;
  if not exists(select 1 from vault_parties where deal_id = p_deal and user_id = auth.uid() and role = 'payer') then raise exception 'רק המשלם יכול להפקיד'; end if;
  if jsonb_array_length(d.milestones) > 0 then raise exception 'בעסקה בשלבים מפקידים כל שלב בנפרד'; end if;
  if d.status <> 'awaiting_payment' then raise exception 'העסקה לא ממתינה לתשלום'; end if;
  if p_method not in ('card','bank','applepay','googlepay','bit') then raise exception 'אמצעי התשלום הזה עוד לא זמין'; end if;
  update vault_deals set status = 'locked', payment_method = p_method, funded_at = now(), release_at = now() + make_interval(days => lock_days), updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'funded', 'הכסף הופקד וננעל בכספת');
  perform vault_notify(p_deal, 'הכסף בכספת ונעול', d.title || ' · ' || d.amount || ' ₪');
end $function$;

-- release (single-payment deals): all release conditions must be ticked first
create or replace function public.vault_release(p_deal uuid) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals; me vault_parties; all_ok boolean;
begin
  select * into me from vault_parties where deal_id = p_deal and user_id = auth.uid();
  if me.id is null then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if jsonb_array_length(d.milestones) > 0 then raise exception 'בעסקה בשלבים משחררים כל שלב בנפרד'; end if;
  if d.status not in ('locked','releasing') then raise exception 'הכספת לא נעולה כרגע'; end if;
  if now() < d.release_at and not d.early_release then raise exception 'הכספת נעולה עד סוף התקופה'; end if;
  if exists(select 1 from jsonb_array_elements(d.conditions) c where not coalesce((c->>'done')::boolean,false)) then raise exception 'קודם צריך לסמן שכל התנאים לשחרור התקיימו'; end if;
  update vault_parties set release_ok = true where id = me.id;
  update vault_deals set status = 'releasing', updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'release_ok', 'אישור לשחרור הכסף');
  select bool_and(release_ok) into all_ok from vault_parties where deal_id = p_deal;
  if all_ok then
    update vault_deals set status = 'released', released_at = now(), updated_at = now() where id = p_deal;
    perform vault_log(p_deal, 'released', 'כל הצדדים אישרו. הכסף שוחרר למקבל');
    perform vault_notify(p_deal, 'הכסף שוחרר', d.title || ' · אפשר למשוך את הכסף');
  else
    perform vault_notify(p_deal, 'ביקשו לשחרר את הכסף', d.title || ' · ממתין לאישור שלך');
  end if;
end $function$;

-- tick / untick a release condition (payer or payee, before release)
create or replace function public.vault_condition(p_deal uuid, p_idx int, p_done boolean) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals; me vault_parties;
begin
  select * into me from vault_parties where deal_id = p_deal and user_id = auth.uid();
  if me.id is null then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if d.status in ('released','withdrawn','refunded','cancelled','rejected') then raise exception 'העסקה כבר נסגרה'; end if;
  if p_idx < 0 or p_idx >= jsonb_array_length(d.conditions) then raise exception 'תנאי לא קיים'; end if;
  update vault_deals set conditions = jsonb_set(conditions, array[p_idx::text], (conditions->p_idx) || jsonb_build_object('done', p_done, 'by', me.role, 'at', now())), updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'condition', case when p_done then 'סומן שהתקיים: ' else 'בוטל הסימון: ' end || (d.conditions->p_idx->>'t'));
end $function$;

-- staged deals: fund a stage (payer), mark delivered (payee), approve release (payer + third)
create or replace function public.vault_stage(p_deal uuid, p_idx int, p_action text, p_method text default null) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals; me vault_parties; m jsonb; st text; oks jsonb; need text[]; done_all boolean;
begin
  select * into me from vault_parties where deal_id = p_deal and user_id = auth.uid();
  if me.id is null then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if p_idx < 0 or p_idx >= jsonb_array_length(d.milestones) then raise exception 'שלב לא קיים'; end if;
  m := d.milestones->p_idx; st := m->>'status';
  if p_action = 'fund' then
    if me.role <> 'payer' then raise exception 'רק המשלם מפקיד'; end if;
    if d.status not in ('awaiting_payment','locked','releasing') then raise exception 'אי אפשר להפקיד בשלב הזה'; end if;
    if st <> 'unpaid' then raise exception 'השלב הזה כבר שולם'; end if;
    if p_method not in ('card','bank','applepay','googlepay','bit') then raise exception 'אמצעי התשלום הזה עוד לא זמין'; end if;
    update vault_deals set milestones = jsonb_set(milestones, array[p_idx::text], m || jsonb_build_object('status','locked','funded_at',now())),
      status = case when status = 'awaiting_payment' then 'locked' else status end,
      payment_method = coalesce(payment_method, p_method), funded_at = coalesce(funded_at, now()),
      release_at = coalesce(release_at, now() + make_interval(days => lock_days)), updated_at = now() where id = p_deal;
    perform vault_log(p_deal, 'funded', 'שלב ' || (p_idx+1) || ' הופקד וננעל: ' || (m->>'t') || ' · ' || (m->>'amount') || ' ₪');
    perform vault_notify(p_deal, 'שלב הופקד לכספת', d.title || ' · ' || (m->>'t'));
  elsif p_action = 'deliver' then
    if me.role <> 'payee' then raise exception 'רק המקבל מסמן מסירה'; end if;
    if st <> 'locked' then raise exception 'אפשר לסמן מסירה רק כשהשלב נעול בכספת'; end if;
    update vault_deals set milestones = jsonb_set(milestones, array[p_idx::text], m || jsonb_build_object('status','delivered','delivered_at',now())), updated_at = now() where id = p_deal;
    perform vault_log(p_deal, 'delivered', 'המקבל סימן שמסר: ' || (m->>'t'));
    perform vault_notify(p_deal, 'סומן שהשלב נמסר', d.title || ' · ' || (m->>'t') || ' · ממתין לאישור שלך');
  elsif p_action = 'release' then
    if me.role not in ('payer','third') then raise exception 'רק המשלם (וצד ג׳ אם יש) מאשרים שחרור'; end if;
    if d.status not in ('locked','releasing') then raise exception 'הכספת לא פעילה כרגע'; end if;
    if st not in ('locked','delivered') then raise exception 'השלב לא נעול בכספת'; end if;
    oks := coalesce(m->'ok','[]'::jsonb);
    if not oks ? me.role then oks := oks || to_jsonb(me.role); end if;
    need := case when d.has_third then array['payer','third'] else array['payer'] end;
    if (select bool_and(oks ? r) from unnest(need) r) then
      m := m || jsonb_build_object('status','released','released_at',now(),'ok',oks);
      perform vault_log(p_deal, 'released', 'שלב ' || (p_idx+1) || ' שוחרר למקבל: ' || (m->>'t') || ' · ' || (m->>'amount') || ' ₪');
      perform vault_notify(p_deal, 'שלב שוחרר', d.title || ' · ' || (m->>'t'));
    else
      m := m || jsonb_build_object('ok',oks);
      perform vault_log(p_deal, 'release_ok', 'אישור לשחרור שלב ' || (p_idx+1));
      perform vault_notify(p_deal, 'ממתין לאישור שחרור', d.title || ' · ' || (m->>'t'));
    end if;
    update vault_deals set milestones = jsonb_set(milestones, array[p_idx::text], m), updated_at = now() where id = p_deal returning * into d;
    select bool_and(x->>'status' = 'released') into done_all from jsonb_array_elements(d.milestones) x;
    if done_all then
      update vault_deals set status = 'released', released_at = now(), updated_at = now() where id = p_deal;
      perform vault_log(p_deal, 'released', 'כל השלבים שוחררו');
    end if;
  else raise exception 'פעולה לא מוכרת';
  end if;
end $function$;
grant execute on function public.vault_condition(uuid,int,boolean) to authenticated;
grant execute on function public.vault_stage(uuid,int,text,text) to authenticated;

-- amount can't be edited directly on staged deals
create or replace function public.vault_respond(p_deal uuid, p_action text, p_changes jsonb default null) returns void language plpgsql security definer set search_path to 'public' as $function$
declare d vault_deals; me vault_parties; all_ok boolean;
begin
  select * into me from vault_parties where deal_id = p_deal and user_id = auth.uid();
  if me.id is null then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if d.status not in ('invited','negotiating') then raise exception 'אי אפשר לשנות את העסקה בשלב הזה'; end if;
  if p_action = 'reject' then
    update vault_deals set status = 'rejected', updated_at = now() where id = p_deal;
    perform vault_log(p_deal, 'rejected', 'העסקה נדחתה');
    perform vault_notify(p_deal, 'העסקה נדחתה', d.title);
    return;
  elsif p_action = 'update' then
    if me.role = 'third' then raise exception 'צד ג׳ לא יכול לשנות תנאים'; end if;
    if jsonb_array_length(d.milestones) > 0 and (p_changes->>'amount') is not null and (p_changes->>'amount')::int <> d.amount then
      raise exception 'בעסקה בשלבים אי אפשר לשנות את הסכום הכולל. פותחים עסקה חדשה עם השלבים המעודכנים';
    end if;
    update vault_deals set
      title = coalesce(nullif(trim(p_changes->>'title'),''), title),
      purpose = coalesce(p_changes->>'purpose', purpose),
      amount = coalesce((p_changes->>'amount')::int, amount),
      lock_days = coalesce((p_changes->>'lock_days')::int, lock_days),
      fee_payer = coalesce(p_changes->>'fee_payer', fee_payer),
      early_release = coalesce((p_changes->>'early_release')::boolean, early_release),
      version = version + 1, updated_at = now()
    where id = p_deal returning * into d;
    update vault_parties set approved_version = case when id = me.id then d.version else null end where deal_id = p_deal;
    perform vault_log(p_deal, 'updated', 'הוצעו תנאים מעודכנים (גרסה ' || d.version || ')');
    perform vault_notify(p_deal, 'הוצעו שינויים בעסקה', d.title || ' · צריך לאשר את התנאים החדשים');
    return;
  elsif p_action = 'approve' then
    update vault_parties set approved_version = d.version where id = me.id;
    perform vault_log(p_deal, 'approved', 'התנאים אושרו');
    select bool_and(user_id is not null and approved_version = d.version) into all_ok from vault_parties where deal_id = p_deal;
    if all_ok then
      update vault_deals set status = 'awaiting_payment', vault_no = 'SS-' || nextval('vault_no_seq'), updated_at = now() where id = p_deal;
      perform vault_log(p_deal, 'opened', 'כל הצדדים אישרו. נפתח חשבון כספת');
      perform vault_notify(p_deal, 'נפתח חשבון כספת', d.title || ' · ממתין לתשלום');
    end if;
    return;
  end if;
  raise exception 'פעולה לא מוכרת';
end $function$;

-- invite preview shows the new fields
create or replace function public.vault_preview(p_code text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare d vault_deals; r text; by_name text;
begin
  select * into d from vault_deals where code = upper(trim(p_code)) or third_code = upper(trim(p_code));
  if d.id is null then return null; end if;
  r := case when d.third_code = upper(trim(p_code)) then 'third' else (select role from vault_parties where deal_id = d.id and user_id is null and role <> 'third' limit 1) end;
  select display_name into by_name from profiles where id = d.created_by;
  return jsonb_build_object('id', d.id, 'title', d.title, 'purpose', d.purpose, 'amount', d.amount, 'lock_days', d.lock_days, 'deal_type', d.deal_type,
    'fee_payer', d.fee_payer, 'fee_pct', d.fee_pct, 'early_release', d.early_release, 'status', d.status, 'my_role', r, 'by', by_name,
    'details', d.details, 'conditions', d.conditions, 'milestones', d.milestones,
    'is_party', exists(select 1 from vault_parties where deal_id = d.id and user_id = auth.uid()));
end $function$;
