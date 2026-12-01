-- ===== "Vault" deals: two (or three) people agree on terms, the payer funds a locked vault,
-- and money is released only when everyone approves (or the team decides a dispute). =====

-- richer profile
alter table public.profile_private add column if not exists address text;
alter table public.profile_private add column if not exists city text;
alter table public.profile_private add column if not exists zip text check (zip is null or zip ~ '^[0-9]{5,7}$');
alter table public.profile_private add column if not exists birth_date date;
grant update (address, city, zip, birth_date) on public.profile_private to authenticated;
alter table public.profiles add column if not exists avatar_url text;
grant update (avatar_url) on public.profiles to authenticated;

insert into storage.buckets (id, name, public) values ('avatars','avatars', true) on conflict (id) do nothing;
drop policy if exists "avatars upload own" on storage.objects;
create policy "avatars upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars update own" on storage.objects;
create policy "avatars update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create sequence if not exists public.vault_no_seq start 100231;

create table if not exists public.vault_deals (
  id uuid primary key default gen_random_uuid(),
  vault_no text unique,
  code text unique not null,
  third_code text unique,
  created_by uuid not null references auth.users(id),
  deal_type text not null default 'goods' check (deal_type in ('goods','service','deposit','loan','other')),
  title text not null check (length(title) between 3 and 120),
  purpose text check (length(purpose) <= 2000),
  amount integer not null check (amount between 50 and 1000000),
  lock_days integer not null check (lock_days between 1 and 365),
  early_release boolean not null default false,
  fee_pct numeric not null default 3,
  fee_payer text not null default 'split' check (fee_payer in ('payer','payee','split')),
  has_third boolean not null default false,
  third_name text,
  version integer not null default 1,
  status text not null default 'invited' check (status in ('invited','negotiating','awaiting_payment','locked','releasing','released','withdrawn','disputed','refunded','cancelled','rejected')),
  payment_method text,
  funded_at timestamptz, release_at timestamptz, released_at timestamptz, withdrawn_at timestamptz,
  withdraw_method text,
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vault_parties (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.vault_deals(id) on delete cascade,
  role text not null check (role in ('payer','payee','third')),
  user_id uuid references auth.users(id),
  approved_version integer,
  release_ok boolean not null default false,
  joined_at timestamptz,
  unique (deal_id, role)
);
create index if not exists vault_parties_user_idx on public.vault_parties(user_id);

create table if not exists public.vault_events (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.vault_deals(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);

alter table public.documents add column if not exists vault_deal_id uuid references public.vault_deals(id) on delete cascade;

alter table public.vault_deals enable row level security;
alter table public.vault_parties enable row level security;
alter table public.vault_events enable row level security;

create or replace function public.is_vault_party(p_deal uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from vault_parties where deal_id = p_deal and user_id = auth.uid());
$$;
revoke all on function public.is_vault_party(uuid) from public, anon;
grant execute on function public.is_vault_party(uuid) to authenticated;

drop policy if exists vault_deals_read on public.vault_deals;
create policy vault_deals_read on public.vault_deals for select to authenticated using (is_vault_party(id) or is_admin());
drop policy if exists vault_parties_read on public.vault_parties;
create policy vault_parties_read on public.vault_parties for select to authenticated using (is_vault_party(deal_id) or is_admin());
drop policy if exists vault_events_read on public.vault_events;
create policy vault_events_read on public.vault_events for select to authenticated using (is_vault_party(deal_id) or is_admin());
-- no insert/update/delete policies: all writes go through the functions below

-- receipts on a vault deal: allowed for its parties
drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents for select to authenticated
  using (owner_id = (select auth.uid()) or is_admin() or (vault_deal_id is not null and is_vault_party(vault_deal_id)));

-- helpers
create or replace function public.vault_log(p_deal uuid, p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into vault_events(deal_id, actor_id, action, detail) values (p_deal, auth.uid(), p_action, p_detail);
$$;
create or replace function public.vault_notify(p_deal uuid, p_title text, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into notifications(user_id, title, body, link)
  select user_id, p_title, p_body, '/vault/?id=' || p_deal from vault_parties
  where deal_id = p_deal and user_id is not null and user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
$$;
revoke all on function public.vault_log(uuid,text,text) from public, anon, authenticated;
revoke all on function public.vault_notify(uuid,text,text) from public, anon, authenticated;

create or replace function public.vault_gen_code() returns text language sql volatile as $$
  select upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1IL', ''), 1, 6));
$$;

-- create
create or replace function public.vault_create(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d vault_deals; my_role text := coalesce(p->>'my_role','payer'); other text;
begin
  if auth.uid() is null then raise exception 'צריך להתחבר'; end if;
  if not exists(select 1 from profiles where id = auth.uid() and phone_verified and id_status in ('pending','verified')) then
    raise exception 'צריך להשלים אימות טלפון ותעודת זהות לפני פתיחת עסקה';
  end if;
  if my_role not in ('payer','payee') then raise exception 'תפקיד לא תקין'; end if;
  other := case when my_role = 'payer' then 'payee' else 'payer' end;
  insert into vault_deals(code, third_code, created_by, deal_type, title, purpose, amount, lock_days, early_release, fee_payer, has_third, third_name)
  values (vault_gen_code(), case when coalesce((p->>'has_third')::boolean,false) then vault_gen_code() end, auth.uid(),
    coalesce(p->>'deal_type','goods'), trim(p->>'title'), nullif(trim(p->>'purpose'),''), (p->>'amount')::int, (p->>'lock_days')::int,
    coalesce((p->>'early_release')::boolean,false), coalesce(p->>'fee_payer','split'), coalesce((p->>'has_third')::boolean,false), nullif(trim(p->>'third_name'),''))
  returning * into d;
  insert into vault_parties(deal_id, role, user_id, approved_version, joined_at) values (d.id, my_role, auth.uid(), 1, now());
  insert into vault_parties(deal_id, role) values (d.id, other);
  if d.has_third then insert into vault_parties(deal_id, role) values (d.id, 'third'); end if;
  perform vault_log(d.id, 'created', 'העסקה נוצרה');
  return jsonb_build_object('id', d.id, 'code', d.code, 'third_code', d.third_code);
end $$;

-- preview by invite code (before joining)
create or replace function public.vault_preview(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d vault_deals; r text; by_name text;
begin
  select * into d from vault_deals where code = upper(trim(p_code)) or third_code = upper(trim(p_code));
  if d.id is null then return null; end if;
  r := case when d.third_code = upper(trim(p_code)) then 'third' else (select role from vault_parties where deal_id = d.id and user_id is null and role <> 'third' limit 1) end;
  select display_name into by_name from profiles where id = d.created_by;
  return jsonb_build_object('id', d.id, 'title', d.title, 'purpose', d.purpose, 'amount', d.amount, 'lock_days', d.lock_days, 'deal_type', d.deal_type,
    'fee_payer', d.fee_payer, 'fee_pct', d.fee_pct, 'early_release', d.early_release, 'status', d.status, 'my_role', r, 'by', by_name,
    'is_party', exists(select 1 from vault_parties where deal_id = d.id and user_id = auth.uid()));
end $$;

-- join with code
create or replace function public.vault_join(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare d vault_deals; r text;
begin
  if auth.uid() is null then raise exception 'צריך להתחבר'; end if;
  select * into d from vault_deals where code = upper(trim(p_code)) or third_code = upper(trim(p_code)) for update;
  if d.id is null then raise exception 'קוד לא נמצא'; end if;
  if exists(select 1 from vault_parties where deal_id = d.id and user_id = auth.uid()) then return d.id; end if;
  if d.status not in ('invited','negotiating') then raise exception 'העסקה כבר לא פתוחה להצטרפות'; end if;
  r := case when d.third_code = upper(trim(p_code)) then 'third' else (select role from vault_parties where deal_id = d.id and user_id is null and role <> 'third' limit 1) end;
  if r is null then raise exception 'כל המקומות בעסקה כבר תפוסים'; end if;
  update vault_parties set user_id = auth.uid(), joined_at = now() where deal_id = d.id and role = r and user_id is null;
  update vault_deals set status = 'negotiating', updated_at = now() where id = d.id;
  perform vault_log(d.id, 'joined', case r when 'third' then 'צד ג׳ הצטרף' when 'payer' then 'המשלם הצטרף' else 'המקבל הצטרף' end);
  perform vault_notify(d.id, 'הצד השני הצטרף לעסקה', d.title || ' · אפשר לעבור על התנאים ולאשר');
  return d.id;
end $$;

-- approve / reject / propose changes
create or replace function public.vault_respond(p_deal uuid, p_action text, p_changes jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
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
end $$;

-- fund (payment simulated in the prototype)
create or replace function public.vault_fund(p_deal uuid, p_method text) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals;
begin
  select * into d from vault_deals where id = p_deal for update;
  if not exists(select 1 from vault_parties where deal_id = p_deal and user_id = auth.uid() and role = 'payer') then raise exception 'רק המשלם יכול להפקיד'; end if;
  if d.status <> 'awaiting_payment' then raise exception 'העסקה לא ממתינה לתשלום'; end if;
  if p_method not in ('card','bank','applepay','googlepay','bit') then raise exception 'אמצעי התשלום הזה עוד לא זמין'; end if;
  update vault_deals set status = 'locked', payment_method = p_method, funded_at = now(), release_at = now() + make_interval(days => lock_days), updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'funded', 'הכסף הופקד וננעל בכספת');
  perform vault_notify(p_deal, 'הכסף בכספת ונעול', d.title || ' · ' || d.amount || ' ₪');
end $$;

-- approve release
create or replace function public.vault_release(p_deal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals; me vault_parties; all_ok boolean;
begin
  select * into me from vault_parties where deal_id = p_deal and user_id = auth.uid();
  if me.id is null then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if d.status not in ('locked','releasing') then raise exception 'הכספת לא נעולה כרגע'; end if;
  if now() < d.release_at and not d.early_release then raise exception 'הכספת נעולה עד סוף התקופה'; end if;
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
end $$;

-- withdraw (payee)
create or replace function public.vault_withdraw(p_deal uuid, p_method text) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals;
begin
  select * into d from vault_deals where id = p_deal for update;
  if not exists(select 1 from vault_parties where deal_id = p_deal and user_id = auth.uid() and role = 'payee') then raise exception 'רק המקבל יכול למשוך'; end if;
  if d.status <> 'released' then raise exception 'הכסף עוד לא שוחרר'; end if;
  update vault_deals set status = 'withdrawn', withdraw_method = p_method, withdrawn_at = now(), updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'withdrawn', 'בקשת משיכה נשלחה');
end $$;

-- dispute / cancel
create or replace function public.vault_dispute(p_deal uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals;
begin
  if not is_vault_party(p_deal) then raise exception 'אין לך גישה לעסקה הזו'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if d.status not in ('locked','releasing') then raise exception 'אפשר לפתוח מחלוקת רק כשהכסף בכספת'; end if;
  update vault_deals set status = 'disputed', updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'disputed', 'נפתחה מחלוקת: ' || left(coalesce(p_reason,''), 500));
  perform vault_notify(p_deal, 'נפתחה מחלוקת', d.title || ' · הצוות בודק');
end $$;

create or replace function public.vault_cancel(p_deal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals;
begin
  select * into d from vault_deals where id = p_deal for update;
  if d.created_by <> auth.uid() then raise exception 'רק מי שפתח את העסקה יכול לבטל'; end if;
  if d.status not in ('invited','negotiating','awaiting_payment') then raise exception 'אי אפשר לבטל אחרי שהכסף הופקד'; end if;
  update vault_deals set status = 'cancelled', updated_at = now() where id = p_deal;
  perform vault_log(p_deal, 'cancelled', 'העסקה בוטלה');
  perform vault_notify(p_deal, 'העסקה בוטלה', d.title);
end $$;

-- admin decides a dispute
create or replace function public.vault_admin_resolve(p_deal uuid, p_outcome text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare d vault_deals;
begin
  if not is_admin() then raise exception 'רק צוות'; end if;
  select * into d from vault_deals where id = p_deal for update;
  if d.status <> 'disputed' then raise exception 'אין מחלוקת פתוחה'; end if;
  if p_outcome = 'release' then
    update vault_deals set status = 'released', released_at = now(), resolution = p_note, updated_at = now() where id = p_deal;
  elsif p_outcome = 'refund' then
    update vault_deals set status = 'refunded', resolution = p_note, updated_at = now() where id = p_deal;
  else raise exception 'הכרעה לא מוכרת'; end if;
  perform vault_log(p_deal, 'resolved', case p_outcome when 'release' then 'הצוות הכריע: הכסף למקבל. ' else 'הצוות הכריע: הכסף חוזר למשלם. ' end || coalesce(p_note,''));
  perform vault_notify(p_deal, 'הוכרעה המחלוקת', d.title);
end $$;

do $$ declare f text; begin
  foreach f in array array['vault_create(jsonb)','vault_preview(text)','vault_join(text)','vault_respond(uuid,text,jsonb)','vault_fund(uuid,text)','vault_release(uuid)','vault_withdraw(uuid,text)','vault_dispute(uuid,text)','vault_cancel(uuid)','vault_admin_resolve(uuid,text,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.vault_gen_code() from public, anon, authenticated;

-- receipts attached to a vault deal
alter table public.documents drop constraint if exists documents_kind_check;
alter table public.documents add constraint documents_kind_check check (kind = any (array['booking','identity','selfie','transfer_proof','evidence','receipt']));
create or replace function public.documents_vault_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.vault_deal_id is not null and not exists(select 1 from vault_parties where deal_id = new.vault_deal_id and user_id = new.owner_id) then
    raise exception 'אפשר לצרף קבלות רק לעסקה שלך';
  end if;
  if new.vault_deal_id is not null then
    insert into vault_events(deal_id, actor_id, action, detail) values (new.vault_deal_id, new.owner_id, 'receipt', 'צורפה קבלה: ' || coalesce(new.file_name,''));
  end if;
  return new;
end $$;
revoke all on function public.documents_vault_check() from public, anon, authenticated;
drop trigger if exists documents_vault_check on public.documents;
create trigger documents_vault_check before insert on public.documents for each row execute function public.documents_vault_check();
