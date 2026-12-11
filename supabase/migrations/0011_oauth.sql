-- =====================================================================
-- OAuth 2.1 for the MCP endpoint: lets Claude (claude.ai, the Claude apps)
-- connect with a "Connect" button instead of a pasted API key.
--   oauth_clients : apps that registered themselves (Dynamic Client Registration)
--   oauth_codes   : one-time authorization codes (10 minutes, PKCE)
--   oauth_tokens  : access + refresh tokens per connection (hashes only)
-- Only the server (service role) touches clients and codes. Owners can see
-- and revoke their own connections from Settings.
-- Run in Supabase Dashboard → SQL Editor after 0010.
-- =====================================================================

create table if not exists public.oauth_clients (
  id text primary key check (char_length(id) <= 100),
  name text not null default 'MCP client' check (char_length(name) <= 200),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 10),
  created_at timestamptz not null default now()
);

create table if not exists public.oauth_codes (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  client_id text not null check (char_length(client_id) <= 2000),
  client_name text not null default '' check (char_length(client_name) <= 200),
  owner_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null check (char_length(redirect_uri) <= 2000),
  code_challenge text not null check (char_length(code_challenge) between 43 and 128),
  scope text not null default '' check (char_length(scope) <= 500),
  resource text not null default '' check (char_length(resource) <= 2000),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists oauth_codes_expires_idx on public.oauth_codes (expires_at);

create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null check (char_length(client_id) <= 2000),
  client_name text not null default '' check (char_length(client_name) <= 200),
  scope text not null default '' check (char_length(scope) <= 500),
  access_hash text not null unique check (access_hash ~ '^[0-9a-f]{64}$'),
  refresh_hash text not null unique check (refresh_hash ~ '^[0-9a-f]{64}$'),
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists oauth_tokens_owner_idx on public.oauth_tokens (owner_id);

alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;
-- clients and codes: no policies, so only the service role can use them.

drop policy if exists "oauth_tokens: owner reads" on public.oauth_tokens;
create policy "oauth_tokens: owner reads" on public.oauth_tokens
  for select using (auth.uid() = owner_id);

drop policy if exists "oauth_tokens: owner deletes" on public.oauth_tokens;
create policy "oauth_tokens: owner deletes" on public.oauth_tokens
  for delete using (auth.uid() = owner_id);

notify pgrst, 'reload schema';
