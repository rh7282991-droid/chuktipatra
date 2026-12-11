-- =====================================================================
-- Personal API keys: let Claude (through the MCP endpoint /api/mcp)
-- create and design contracts for the key's owner.
-- Only a SHA-256 hash of each key is stored; the key is shown once.
-- Run in Supabase Dashboard → SQL Editor after 0004.
-- =====================================================================

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  prefix text not null check (char_length(prefix) <= 20),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists api_keys_owner_idx on public.api_keys (owner_id);

alter table public.api_keys enable row level security;

drop policy if exists "api_keys: owner reads" on public.api_keys;
create policy "api_keys: owner reads" on public.api_keys
  for select using (auth.uid() = owner_id);

drop policy if exists "api_keys: owner creates" on public.api_keys;
create policy "api_keys: owner creates" on public.api_keys
  for insert with check (auth.uid() = owner_id);

drop policy if exists "api_keys: owner deletes" on public.api_keys;
create policy "api_keys: owner deletes" on public.api_keys
  for delete using (auth.uid() = owner_id);

notify pgrst, 'reload schema';
