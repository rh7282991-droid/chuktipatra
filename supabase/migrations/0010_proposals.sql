-- =====================================================================
-- Proposals: proposal → contract → invoice in one line.
-- The freelancer sends a designed proposal (price lines, advance %).
-- The client opens it through a private link (share_token, read with the
-- service role on the server) and accepts or declines it. Accepting leads
-- into signing the linked contract; once that is signed, the advance
-- invoice is created by itself (invoice_id).
-- Run in Supabase Dashboard → SQL Editor after 0009.
-- =====================================================================

create table if not exists public.proposals (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references auth.users (id) on delete cascade,
  client_id        uuid references public.clients (id) on delete set null,
  contract_id      uuid references public.contracts (id) on delete set null,
  invoice_id       uuid references public.invoices (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 200),
  client_name      text not null check (char_length(client_name) between 1 and 200),
  client_email     text not null default '' check (char_length(client_email) <= 320),
  -- [{ "description": text, "amount": number }]
  items            jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  currency         text not null default 'BDT' check (currency in ('BDT', 'USD')),
  total            numeric(14, 2) not null check (total >= 0),
  advance_percent  integer not null default 0 check (advance_percent between 0 and 100),
  valid_until      date,
  doc              jsonb not null,
  status           text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined')),
  share_token      text unique,
  sent_at          timestamptz,
  viewed_at        timestamptz,
  responded_at     timestamptz,
  responder_name   text not null default '' check (char_length(responder_name) <= 200),
  responder_ip     text,
  decline_reason   text not null default '' check (char_length(decline_reason) <= 2000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (status = 'draft' or share_token is not null)
);

create index if not exists proposals_owner_idx on public.proposals (owner_id, created_at desc);
create index if not exists proposals_contract_idx on public.proposals (contract_id);
create index if not exists proposals_client_idx on public.proposals (client_id);

drop trigger if exists proposals_touch_updated_at on public.proposals;
create trigger proposals_touch_updated_at
  before update on public.proposals
  for each row execute function public.touch_updated_at();

alter table public.proposals enable row level security;

drop policy if exists "proposals: owner all" on public.proposals;
create policy "proposals: owner all" on public.proposals
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Saved templates can now also be proposal designs.
alter table public.contract_templates drop constraint if exists contract_templates_kind_check;
alter table public.contract_templates
  add constraint contract_templates_kind_check check (kind in ('contract', 'invoice', 'proposal'));

notify pgrst, 'reload schema';
