-- =====================================================================
-- Part payments, discount and VAT on invoices.
-- Each payment is its own row. A trigger keeps the invoice's paid_amount,
-- status, paid_at and paid_method in step, so an invoice becomes "paid"
-- by itself when the payments add up to its total.
-- Safe to run twice. Run in Supabase Dashboard -> SQL Editor after 0013.
-- =====================================================================

alter table public.invoices
  add column if not exists discount    numeric(14, 2) not null default 0 check (discount >= 0),
  add column if not exists vat_percent numeric(5, 2)  not null default 0 check (vat_percent between 0 and 100),
  add column if not exists paid_amount numeric(14, 2) not null default 0 check (paid_amount >= 0);

create table if not exists public.invoice_payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  owner_id    uuid not null references auth.users (id) on delete cascade,
  amount      numeric(14, 2) not null check (amount > 0),
  paid_on     date not null,
  method      text not null default '' check (char_length(method) <= 100),
  created_at  timestamptz not null default now()
);
create index if not exists invoice_payments_invoice_idx on public.invoice_payments (invoice_id, paid_on);
create index if not exists invoice_payments_owner_idx on public.invoice_payments (owner_id, paid_on);

alter table public.invoice_payments enable row level security;

drop policy if exists "invoice_payments: owner reads" on public.invoice_payments;
create policy "invoice_payments: owner reads" on public.invoice_payments
  for select using (auth.uid() = owner_id);
drop policy if exists "invoice_payments: owner creates" on public.invoice_payments;
create policy "invoice_payments: owner creates" on public.invoice_payments
  for insert with check (
    auth.uid() = owner_id
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = auth.uid())
  );
drop policy if exists "invoice_payments: owner deletes" on public.invoice_payments;
create policy "invoice_payments: owner deletes" on public.invoice_payments
  for delete using (auth.uid() = owner_id);

-- After a payment is added or removed. The invoice row is locked first, so
-- two payments at the same moment can't both slip under the total.
create or replace function public.sync_invoice_payments()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_total   numeric;
  v_paid    numeric;
  v_on      date;
  v_method  text;
begin
  select total into v_total from public.invoices where id = v_invoice for update;
  if not found then
    return null; -- the invoice itself is being deleted
  end if;
  select coalesce(sum(amount), 0) into v_paid from public.invoice_payments where invoice_id = v_invoice;
  if tg_op = 'INSERT' and v_paid > v_total then
    raise exception 'payments are more than the invoice total' using errcode = '23514';
  end if;
  select paid_on, method into v_on, v_method
    from public.invoice_payments where invoice_id = v_invoice
    order by paid_on desc, created_at desc limit 1;
  update public.invoices set
    paid_amount = v_paid,
    status      = case when v_paid > 0 and v_paid >= v_total then 'paid' else 'unpaid' end,
    paid_at     = case when v_paid > 0 and v_paid >= v_total then v_on end,
    paid_method = case when v_paid > 0 and v_paid >= v_total then v_method else '' end
  where id = v_invoice;
  return null;
end;
$$;

-- Invoices marked paid before this: one payment for the full amount.
-- (Before the trigger exists, so their dates stay exactly as they are.)
drop trigger if exists invoice_payments_sync on public.invoice_payments;
insert into public.invoice_payments (invoice_id, owner_id, amount, paid_on, method)
  select i.id, i.owner_id, i.total, i.paid_at, i.paid_method
  from public.invoices i
  where i.status = 'paid' and i.total > 0
    and not exists (select 1 from public.invoice_payments p where p.invoice_id = i.id);
update public.invoices set paid_amount = total where status = 'paid' and paid_amount <> total;

create trigger invoice_payments_sync
  after insert or delete on public.invoice_payments
  for each row execute function public.sync_invoice_payments();

-- Editing an invoice: the new total can't go below what was already paid,
-- and a total lowered to exactly that amount makes the invoice paid.
create or replace function public.check_invoice_total()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_on     date;
  v_method text;
begin
  if new.total = old.total or new.paid_amount = 0 then
    return new;
  end if;
  if new.total < new.paid_amount then
    raise exception 'total is less than what was already paid' using errcode = '23514';
  end if;
  if new.total = new.paid_amount then
    select paid_on, method into v_on, v_method
      from public.invoice_payments where invoice_id = new.id
      order by paid_on desc, created_at desc limit 1;
    new.status := 'paid';
    new.paid_at := coalesce(v_on, current_date);
    new.paid_method := coalesce(v_method, '');
  else
    new.status := 'unpaid';
    new.paid_at := null;
    new.paid_method := '';
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_check_total on public.invoices;
create trigger invoices_check_total
  before update of total on public.invoices
  for each row execute function public.check_invoice_total();

notify pgrst, 'reload schema';
