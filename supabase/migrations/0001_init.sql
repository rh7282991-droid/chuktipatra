-- =====================================================================
-- Chuktipatra MVP — initial schema
-- Run this in Supabase Dashboard → SQL Editor (or `supabase db push`).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- profiles: one row per freelancer (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null,
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: owner can read"
  on public.profiles for select using (auth.uid() = id);
create policy "profiles: owner can update"
  on public.profiles for update using (auth.uid() = id);

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- contracts
-- ---------------------------------------------------------------------
create type public.contract_status as enum ('draft', 'sent', 'signed');
create type public.currency_code   as enum ('USD', 'BDT');

create table public.contracts (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references auth.users (id) on delete cascade,
  status              public.contract_status not null default 'draft',

  -- Form answers (kept so the contract can be regenerated later)
  project_name        text not null,
  client_name         text not null,
  client_email        text not null,
  scope               text not null,
  deliverables        text not null,
  revisions           integer not null check (revisions >= 0),
  total_amount        numeric(14, 2) not null check (total_amount >= 0),
  currency            public.currency_code not null,
  -- [{ "title": "Design", "amount": 200, "due_date": "2027-01-15" }, ...]
  milestones          jsonb not null default '[]'::jsonb,
  deadline            date not null,
  payment_terms       text not null,
  late_payment_terms  text not null,

  -- The filled English contract (editable while status = 'draft')
  content             text not null default '',
  template_version    text not null default 'v1',
  -- true if the LLM filled the blanks, false if the raw-input fallback was used
  llm_filled          boolean not null default false,

  -- Unique link for the client. Set when the contract is sent.
  share_token         text unique,
  sent_at             timestamptz,
  signed_at           timestamptz,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index contracts_owner_idx on public.contracts (owner_id, created_at desc);

alter table public.contracts enable row level security;

-- Freelancers see and manage only their own contracts.
-- The client (no account) never touches this table directly: the server
-- looks the contract up by share_token with the service-role key.
create policy "contracts: owner can read"
  on public.contracts for select using (auth.uid() = owner_id);
create policy "contracts: owner can insert"
  on public.contracts for insert with check (auth.uid() = owner_id);
create policy "contracts: owner can update drafts"
  on public.contracts for update
  using (auth.uid() = owner_id and status = 'draft')
  with check (auth.uid() = owner_id);
create policy "contracts: owner can delete drafts"
  on public.contracts for delete
  using (auth.uid() = owner_id and status = 'draft');

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger contracts_touch_updated_at
  before update on public.contracts
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- signatures: proof of signing (one per party per contract)
-- ---------------------------------------------------------------------
create type public.signer_party as enum ('freelancer', 'client');

create table public.signatures (
  id            uuid primary key default gen_random_uuid(),
  contract_id   uuid not null references public.contracts (id) on delete cascade,
  party         public.signer_party not null,
  signer_name   text not null,
  signer_email  text,
  ip_address    text,
  user_agent    text,
  -- SHA-256 of contracts.content at the moment of signing
  content_hash  text not null,
  signed_at     timestamptz not null default now(),
  unique (contract_id, party)
);

alter table public.signatures enable row level security;

-- Owners can read signatures on their contracts. Inserts happen only on the
-- server with the service-role key (which bypasses RLS), after checks.
create policy "signatures: owner can read"
  on public.signatures for select
  using (exists (
    select 1 from public.contracts c
    where c.id = contract_id and c.owner_id = auth.uid()
  ));
