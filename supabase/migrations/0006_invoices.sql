-- =====================================================================
-- Invoices and payment tracking.
-- An invoice can come from a signed contract (contract_id) or stand
-- alone. Clients see it through a private link (share_token), read with
-- the service role on the server, like the signing link.
-- "Overdue" is not stored: it is an unpaid invoice past its due date.
-- Run in Supabase Dashboard → SQL Editor after 0005.
-- =====================================================================

create table if not exists public.invoices (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  client_id     uuid references public.clients (id) on delete set null,
  contract_id   uuid references public.contracts (id) on delete set null,
  number        integer not null check (number > 0),
  title         text not null check (char_length(title) between 1 and 200),
  client_name   text not null check (char_length(client_name) between 1 and 200),
  client_email  text not null default '' check (char_length(client_email) <= 320),
  -- [{ "description": text, "amount": number }]
  items         jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  currency      text not null default 'BDT' check (currency in ('BDT', 'USD')),
  total         numeric(14, 2) not null check (total >= 0),
  issue_date    date not null default current_date,
  due_date      date not null,
  status        text not null default 'unpaid' check (status in ('unpaid', 'paid')),
  paid_at       date,
  paid_method   text not null default '' check (char_length(paid_method) <= 100),
  payment_info  text not null default '' check (char_length(payment_info) <= 2000),
  notes         text not null default '' check (char_length(notes) <= 2000),
  share_token   text not null unique,
  viewed_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (owner_id, number),
  check (due_date >= issue_date),
  check ((status = 'paid') = (paid_at is not null))
);

create index if not exists invoices_owner_idx on public.invoices (owner_id, created_at desc);
create index if not exists invoices_contract_idx on public.invoices (contract_id);
create index if not exists invoices_client_idx on public.invoices (client_id);

drop trigger if exists invoices_touch_updated_at on public.invoices;
create trigger invoices_touch_updated_at
  before update on public.invoices
  for each row execute function public.touch_updated_at();

alter table public.invoices enable row level security;

drop policy if exists "invoices: owner all" on public.invoices;
create policy "invoices: owner all" on public.invoices
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Payments show up in the client's timeline.
alter type public.activity_kind add value if not exists 'payment';

notify pgrst, 'reload schema';
