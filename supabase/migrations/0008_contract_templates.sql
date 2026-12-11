-- =====================================================================
-- Saved templates: a freelancer can save a designed contract as their
-- own template and start new contracts from it later.
-- Run in Supabase Dashboard → SQL Editor after 0007.
-- =====================================================================

create table if not exists public.contract_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);

create index if not exists contract_templates_owner_idx on public.contract_templates (owner_id, created_at desc);

drop trigger if exists contract_templates_touch on public.contract_templates;
create trigger contract_templates_touch before update on public.contract_templates
  for each row execute function public.touch_updated_at();

alter table public.contract_templates enable row level security;

drop policy if exists "contract_templates: owner all" on public.contract_templates;
create policy "contract_templates: owner all" on public.contract_templates
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

notify pgrst, 'reload schema';
