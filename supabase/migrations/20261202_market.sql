-- ===== Marketplace: people list things to sell (second-hand, vacations, tickets...),
-- the team checks the listing and its proofs, and every purchase goes through a vault deal. =====

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('vacation','tickets','phones','electronics','vehicles','home','fashion','kids','sport','other')),
  title text not null check (length(title) between 3 and 100),
  description text not null check (length(description) between 20 and 4000),
  price integer not null check (price between 10 and 1000000),
  original_price integer check (original_price is null or original_price between 1 and 2000000),
  condition text check (condition is null or condition in ('new','like_new','good','fair')),
  city text check (city is null or length(city) <= 60),
  delivery text[] not null default '{}',
  details jsonb not null default '{}'::jsonb,
  photos text[] not null default '{}' check (cardinality(photos) <= 10),
  proofs text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','active','reserved','sold','rejected','removed')),
  reject_reason text,
  proof_ok boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_browse_idx on public.items(status, category, created_at desc);
create index if not exists items_seller_idx on public.items(seller_id);

alter table public.items enable row level security;
drop policy if exists items_public on public.items;
create policy items_public on public.items for select to anon, authenticated using (status in ('active','reserved','sold'));
drop policy if exists items_own on public.items;
create policy items_own on public.items for select to authenticated using (seller_id = (select auth.uid()) or is_admin());
grant select on public.items to anon, authenticated;
-- no insert/update/delete policies: all writes go through the functions below

-- a vault deal can come from a listing
alter table public.vault_deals add column if not exists item_id uuid references public.items(id) on delete set null;
create index if not exists vault_deals_item_idx on public.vault_deals(item_id);

-- proofs (receipts, booking confirmations...) live in the private documents bucket
alter table public.documents add column if not exists item_id uuid references public.items(id) on delete cascade;
alter table public.documents add column if not exists label text check (label is null or length(label) <= 80);
alter table public.documents drop constraint if exists documents_kind_check;
alter table public.documents add constraint documents_kind_check check (kind = any (array['booking','identity','selfie','transfer_proof','evidence','receipt','proof']));

-- photos: public bucket, each user writes only in their own folder
insert into storage.buckets (id, name, public) values ('item-photos','item-photos', true) on conflict (id) do nothing;
drop policy if exists "item photos upload own" on storage.objects;
create policy "item photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "item photos update own" on storage.objects;
create policy "item photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "item photos delete own" on storage.objects;
create policy "item photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- create or edit a listing (always goes to review)
create or replace function public.item_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id','')::uuid; it items; v_photos text[]; v_delivery text[]; v_proofs uuid[]; n int;
begin
  if auth.uid() is null then raise exception 'צריך להתחבר'; end if;
  if not exists(select 1 from profiles where id = auth.uid() and phone_verified and id_status in ('pending','verified')) then
    raise exception 'צריך להשלים אימות טלפון ותעודת זהות לפני פרסום';
  end if;
  v_photos := coalesce(array(select jsonb_array_elements_text(p->'photos')), '{}');
  v_delivery := coalesce(array(select jsonb_array_elements_text(p->'delivery')), '{}');
  v_proofs := coalesce(array(select (jsonb_array_elements_text(p->'proof_ids'))::uuid), '{}');
  if cardinality(v_photos) < 1 then raise exception 'צריך לפחות תמונה אחת'; end if;
  if exists(select 1 from unnest(v_photos) x where x not like auth.uid()::text || '/%') then raise exception 'תמונה לא תקינה'; end if;
  if cardinality(v_delivery) < 1 or exists(select 1 from unnest(v_delivery) x where x not in ('pickup','shipping','transfer')) then raise exception 'צריך לבחור איך הפריט נמסר'; end if;

  if v_id is null then
    insert into items(seller_id, category, title, description, price, original_price, condition, city, delivery, details, photos)
    values (auth.uid(), p->>'category', trim(p->>'title'), trim(p->>'description'), (p->>'price')::int, nullif(p->>'original_price','')::int,
      nullif(p->>'condition',''), nullif(trim(p->>'city'),''), v_delivery, coalesce(p->'details','{}'::jsonb), v_photos)
    returning id into v_id;
  else
    select * into it from items where id = v_id for update;
    if it.id is null or it.seller_id <> auth.uid() then raise exception 'אין לך הרשאה לערוך את המודעה'; end if;
    if it.status in ('reserved','sold') then raise exception 'אי אפשר לערוך מודעה שכבר נמכרה או שהכסף עליה בכספת'; end if;
    update items set category = p->>'category', title = trim(p->>'title'), description = trim(p->>'description'), price = (p->>'price')::int,
      original_price = nullif(p->>'original_price','')::int, condition = nullif(p->>'condition',''), city = nullif(trim(p->>'city'),''),
      delivery = v_delivery, details = coalesce(p->'details','{}'::jsonb), photos = v_photos,
      status = 'pending', reject_reason = null, updated_at = now()
    where id = v_id;
  end if;

  update documents set item_id = v_id where id = any(v_proofs) and owner_id = auth.uid() and kind = 'proof';
  update items set proofs = coalesce((select array_agg(distinct coalesce(label,'מסמך')) from documents where item_id = v_id), '{}') where id = v_id;
  select count(*) into n from documents where item_id = v_id;
  if (p->>'category') in ('vacation','tickets') and n = 0 then
    raise exception 'בחופשות וכרטיסים חובה לצרף אישור הזמנה או קבלה';
  end if;
  return v_id;
end $$;

-- seller takes a listing down
create or replace function public.item_remove(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update items set status = 'removed', updated_at = now()
  where id = p_item and seller_id = auth.uid() and status in ('pending','active','rejected');
  if not found then raise exception 'אי אפשר להוריד את המודעה בשלב הזה'; end if;
end $$;

-- team approves / rejects a listing
create or replace function public.item_review(p_item uuid, p_ok boolean, p_reason text default null, p_proof_ok boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare it items;
begin
  if not is_admin() then raise exception 'רק צוות'; end if;
  select * into it from items where id = p_item for update;
  if it.id is null then raise exception 'המודעה לא נמצאה'; end if;
  if p_ok then
    update items set status = 'active', proof_ok = coalesce(p_proof_ok, false), reject_reason = null, updated_at = now() where id = p_item;
    insert into notifications(user_id, title, body, link) values (it.seller_id, 'המודעה שלך באוויר', it.title, '/market/item/?id=' || p_item);
  else
    update items set status = 'rejected', reject_reason = left(coalesce(p_reason,''), 500), updated_at = now() where id = p_item;
    insert into notifications(user_id, title, body, link) values (it.seller_id, 'המודעה צריכה תיקון', it.title || ' · ' || coalesce(p_reason,''), '/market/sell/?id=' || p_item);
  end if;
end $$;

-- buyer clicks "buy through the vault": a vault deal is opened with the seller already in it
create or replace function public.item_buy(p_item uuid, p_lock_days int default 7) returns uuid
language plpgsql security definer set search_path = public as $$
declare it items; d vault_deals; v_existing uuid;
begin
  if auth.uid() is null then raise exception 'צריך להתחבר'; end if;
  if not exists(select 1 from profiles where id = auth.uid() and phone_verified and id_status in ('pending','verified')) then
    raise exception 'צריך להשלים אימות טלפון ותעודת זהות לפני קנייה';
  end if;
  select * into it from items where id = p_item;
  if it.id is null or it.status <> 'active' then raise exception 'הפריט כבר לא זמין'; end if;
  if it.seller_id = auth.uid() then raise exception 'אי אפשר לקנות פריט של עצמך'; end if;
  if coalesce(p_lock_days, 7) not between 1 and 365 then raise exception 'זמן בכספת: בין יום אחד ל-365 ימים'; end if;
  select vd.id into v_existing from vault_deals vd join vault_parties vp on vp.deal_id = vd.id and vp.role = 'payer' and vp.user_id = auth.uid()
    where vd.item_id = p_item and vd.status in ('invited','negotiating','awaiting_payment','locked','releasing','disputed') limit 1;
  if v_existing is not null then return v_existing; end if;
  insert into vault_deals(code, created_by, deal_type, title, purpose, amount, lock_days, early_release, fee_payer, status, item_id)
  values (vault_gen_code(), auth.uid(), 'goods', it.title, left(it.description, 1900), it.price, coalesce(p_lock_days, 7), true, 'split', 'negotiating', it.id)
  returning * into d;
  insert into vault_parties(deal_id, role, user_id, approved_version, joined_at) values (d.id, 'payer', auth.uid(), 1, now()), (d.id, 'payee', it.seller_id, null, now());
  perform vault_log(d.id, 'created', 'בקשת קנייה מהמודעה');
  perform vault_notify(d.id, 'מישהו רוצה לקנות: ' || it.title, 'אשרו את העסקה, והקונה יפקיד את הכסף בכספת');
  return d.id;
end $$;

-- keep the listing in sync with its vault deal
create or replace function public.vault_item_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.item_id is null or new.status = old.status then return new; end if;
  if new.status = 'locked' then
    update items set status = 'reserved', updated_at = now() where id = new.item_id and status = 'active';
    if not found then raise exception 'הפריט כבר נמכר למישהו אחר'; end if;
  elsif new.status = 'released' then
    update items set status = 'sold', updated_at = now() where id = new.item_id;
  elsif new.status in ('refunded','cancelled','rejected') and old.status in ('locked','releasing','disputed') then
    update items set status = 'active', updated_at = now() where id = new.item_id and status = 'reserved';
  end if;
  return new;
end $$;
drop trigger if exists vault_item_sync on public.vault_deals;
create trigger vault_item_sync before update of status on public.vault_deals for each row execute function public.vault_item_sync();

-- a proof can only be attached to your own listing
create or replace function public.documents_item_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.item_id is not null and not exists(select 1 from items where id = new.item_id and seller_id = new.owner_id) then
    raise exception 'אפשר לצרף מסמכים רק למודעה שלך';
  end if;
  return new;
end $$;
drop trigger if exists documents_item_check on public.documents;
create trigger documents_item_check before insert or update of item_id on public.documents for each row execute function public.documents_item_check();

do $$ declare f text; begin
  foreach f in array array['item_save(jsonb)','item_remove(uuid)','item_review(uuid,boolean,text,boolean)','item_buy(uuid,integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.vault_item_sync() from public, anon, authenticated;
revoke all on function public.documents_item_check() from public, anon, authenticated;

-- the same proof file uploaded twice (e.g. one booking sold to two people) is flagged for the team
create or replace function public.document_before_insert() returns trigger
language plpgsql security definer set search_path to '' as $function$
declare dup uuid; dup_owner uuid;
begin
  if auth.uid() is not null then new.owner_id := auth.uid(); end if;
  if new.listing_id is not null and not exists(select 1 from public.listings where id=new.listing_id and seller_id=new.owner_id) then
    raise exception 'אפשר לצרף מסמכים רק למודעה שלך';
  end if;
  if new.order_id is not null and not exists(select 1 from public.orders where id=new.order_id and (buyer_id=new.owner_id or seller_id=new.owner_id)) then
    raise exception 'אפשר לצרף מסמכים רק לעסקה שלך';
  end if;
  select id, owner_id into dup, dup_owner from public.documents
    where sha256 = new.sha256 and kind = new.kind and kind in ('booking','identity','proof')
    order by created_at limit 1;
  if dup is not null then
    new.duplicate_of := dup;
    if new.listing_id is not null then
      update public.listings set flags = array_append(array_remove(flags,'duplicate_document'),'duplicate_document') where id = new.listing_id;
    end if;
    insert into public.audit_log(actor_id, listing_id, target_user, action, detail)
    values (new.owner_id, new.listing_id, new.owner_id, 'duplicate_document',
      case when dup_owner = new.owner_id then 'אותו מסמך הועלה שוב על ידי אותו משתמש' else 'מסמך זהה כבר הועלה על ידי משתמש אחר' end);
  end if;
  if new.kind='identity' then
    update public.profiles set id_status = case when id_status='verified' then 'verified' else 'pending' end where id = new.owner_id;
  end if;
  return new;
end $function$;
