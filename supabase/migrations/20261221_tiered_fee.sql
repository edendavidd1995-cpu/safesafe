-- Fee by deal size: 1% up to 100k, then lower down to 0.6% above 5M (one rate for the whole amount).
create or replace function public.vault_fee_pct(p_amount bigint) returns numeric language sql immutable set search_path to 'public' as $$
  select case when p_amount <= 100000 then 1.0 when p_amount <= 500000 then 0.9 when p_amount <= 1000000 then 0.8 when p_amount <= 5000000 then 0.7 else 0.6 end::numeric
$$;
create or replace function public.vault_set_fee() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' or (new.amount is distinct from old.amount and new.status in ('invited','negotiating')) then
    new.fee_pct := vault_fee_pct(new.amount);
  end if;
  return new;
end $$;
create or replace trigger vault_set_fee before insert or update of amount on vault_deals for each row execute function vault_set_fee();
alter table vault_deals alter column fee_pct set default 1;
update vault_deals set fee_pct = vault_fee_pct(amount) where status in ('invited','negotiating','awaiting_payment');

-- marginal brackets (like income tax): each rate applies only to its slice
create or replace function public.vault_fee_total(p_amount bigint) returns numeric language sql immutable set search_path to 'public' as $$
  select (least(p_amount,100000)*0.01 + greatest(least(p_amount,500000)-100000,0)*0.009 + greatest(least(p_amount,1000000)-500000,0)*0.008
        + greatest(least(p_amount,5000000)-1000000,0)*0.007 + greatest(p_amount-5000000,0)*0.006)::numeric
$$;
create or replace function public.vault_fee_pct(p_amount bigint) returns numeric language sql immutable set search_path to 'public' as $$
  select case when coalesce(p_amount,0) <= 0 then 1.0 else round(vault_fee_total(p_amount) * 100 / p_amount, 8) end
$$;
update vault_deals set fee_pct = vault_fee_pct(amount) where status in ('invited','negotiating','awaiting_payment');
