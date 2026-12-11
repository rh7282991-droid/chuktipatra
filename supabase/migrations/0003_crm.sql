-- =====================================================================
-- CRM: business branding, clients, deals (pipeline), activity, tasks.
-- Run in Supabase Dashboard → SQL Editor after 0002.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Branding on the freelancer's profile (shown on the agreement letterhead)
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists business_name text not null default '',
  add column if not exists phone         text not null default '',
  add column if not exists address       text not null default '',
  add column if not exists website       text not null default '',
  -- Small PNG/JPEG logo as a data URL (resized in the browser).
  add column if not exists logo          text
    check (logo is null or (
      (logo like 'data:image/png;base64,%' or logo like 'data:image/jpeg;base64,%')
      and length(logo) <= 400000
    ));

-- ---------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------
do $$ begin
  create type public.client_status as enum ('lead', 'active', 'past');
exception when duplicate_object then null; end $$;

create table if not exists public.clients (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  company     text not null default '',
  email       text not null default '',
  phone       text not null default '',
  country     text not null default '',
  website     text not null default '',
  notes       text not null default '',
  status      public.client_status not null default 'lead',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists clients_owner_idx on public.clients (owner_id, created_at desc);
create unique index if not exists clients_owner_email_idx
  on public.clients (owner_id, lower(email)) where email <> '';

alter table public.clients enable row level security;
drop policy if exists "clients: owner all" on public.clients;
create policy "clients: owner all" on public.clients
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop trigger if exists clients_touch_updated_at on public.clients;
create trigger clients_touch_updated_at
  before update on public.clients
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- deals (sales pipeline)
-- ---------------------------------------------------------------------
do $$ begin
  create type public.deal_stage as enum ('lead', 'proposal', 'negotiation', 'won', 'lost');
exception when duplicate_object then null; end $$;

create table if not exists public.deals (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users (id) on delete cascade,
  client_id       uuid not null references public.clients (id) on delete cascade,
  title           text not null,
  value           numeric(14, 2) not null default 0 check (value >= 0),
  currency        public.currency_code not null default 'USD',
  stage           public.deal_stage not null default 'lead',
  expected_close  date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists deals_owner_idx on public.deals (owner_id, stage);
create index if not exists deals_client_idx on public.deals (client_id);

alter table public.deals enable row level security;
drop policy if exists "deals: owner all" on public.deals;
create policy "deals: owner all" on public.deals
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop trigger if exists deals_touch_updated_at on public.deals;
create trigger deals_touch_updated_at
  before update on public.deals
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- activities (notes, calls, emails, meetings, contract events)
-- ---------------------------------------------------------------------
do $$ begin
  create type public.activity_kind as enum ('note', 'call', 'email', 'meeting', 'contract');
exception when duplicate_object then null; end $$;

create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  client_id   uuid not null references public.clients (id) on delete cascade,
  kind        public.activity_kind not null default 'note',
  body        text not null check (length(body) between 1 and 5000),
  created_at  timestamptz not null default now()
);
create index if not exists activities_client_idx on public.activities (client_id, created_at desc);
create index if not exists activities_owner_idx on public.activities (owner_id, created_at desc);

alter table public.activities enable row level security;
drop policy if exists "activities: owner all" on public.activities;
create policy "activities: owner all" on public.activities
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ---------------------------------------------------------------------
-- tasks (follow-ups)
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  client_id   uuid references public.clients (id) on delete set null,
  title       text not null check (length(title) between 1 and 300),
  due_date    date,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists tasks_owner_idx on public.tasks (owner_id, done, due_date);

alter table public.tasks enable row level security;
drop policy if exists "tasks: owner all" on public.tasks;
create policy "tasks: owner all" on public.tasks
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ---------------------------------------------------------------------
-- Link contracts to clients, and create clients for existing contracts
-- ---------------------------------------------------------------------
alter table public.contracts
  add column if not exists client_id uuid references public.clients (id) on delete set null;
create index if not exists contracts_client_idx on public.contracts (client_id);

insert into public.clients (owner_id, name, email, status)
select distinct on (c.owner_id, lower(c.client_email))
       c.owner_id, c.client_name, c.client_email,
       (case when c.status = 'signed' then 'active' else 'lead' end)::public.client_status
from public.contracts c
where not exists (
  select 1 from public.clients x
  where x.owner_id = c.owner_id and lower(x.email) = lower(c.client_email)
)
order by c.owner_id, lower(c.client_email), c.created_at desc;

update public.contracts c
set client_id = cl.id
from public.clients cl
where c.client_id is null
  and cl.owner_id = c.owner_id
  and lower(cl.email) = lower(c.client_email);
