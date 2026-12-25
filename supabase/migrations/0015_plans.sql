-- =====================================================================
-- Packages, manual payments and the admin dashboard.
-- A customer sends money by hand (bKash, Nagad…), then sends the
-- transaction id and a screenshot (plan_requests). An admin checks it and
-- approves it, which starts or extends the package (subscriptions).
-- Triggers refuse new work without a package, or past its monthly limit;
-- everything already made stays open to read, send, sign and get paid.
-- Safe to run twice. Run in Supabase Dashboard -> SQL Editor after 0014.
--
-- Afterwards make yourself the admin (once, with your own email):
--   insert into public.admins (user_id)
--     select id from auth.users where email = 'YOU@EXAMPLE.COM';
-- =====================================================================

create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.plans (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name        text not null check (char_length(name) between 1 and 60),
  tagline     text not null default '' check (char_length(tagline) <= 200),
  price       integer not null check (price between 0 and 10000000), -- taka, one month
  job_limit   integer check (job_limit > 0),                         -- new jobs a month; null = no limit
  features    text[] not null default '{}' check (features <@ array['templates', 'reminders', 'claude', 'connect']),
  points      text[] not null default '{}',                          -- what the price list says
  active      boolean not null default true,                         -- can be bought
  sort        integer not null default 0,
  created_at  timestamptz not null default now()
);

insert into public.plans (id, name, tagline, price, job_limit, features, points, sort) values
  ('starter', 'স্টার্টার', 'একা কাজ করেন, মাসে কয়েকটা ক্লায়েন্ট।', 300, 10, '{}',
   array['মাসে ১০টা ক্লায়েন্টের কাজ', 'প্রপোজাল, কন্ট্রাক্ট, ইনভয়েস', 'মোবাইলে সাইন', 'PDF ডাউনলোড'], 1),
  ('business', 'বিজনেস', 'নিয়মিত ক্লায়েন্ট আসে, বা ছোট এজেন্সি।', 1000, null, array['templates', 'reminders', 'claude', 'connect'],
   array['যত খুশি ক্লায়েন্টের কাজ', 'স্টার্টারের সবকিছু', 'নিজের ডিজাইন টেমপ্লেট করে রাখা', 'বাকি টাকার রিমাইন্ডার', 'Claude AI দিয়ে চুক্তি, ইনভয়েস বানানো', 'নিজের Supabase বা CRM কানেক্ট করা'], 2)
on conflict (id) do nothing;

create table if not exists public.subscriptions (
  owner_id        uuid primary key references auth.users (id) on delete cascade,
  plan_id         text not null references public.plans (id),
  starts_at       timestamptz not null default now(),
  ends_at         timestamptz,                                       -- null = no end
  paused          boolean not null default false,
  extra_jobs      integer not null default 0 check (extra_jobs between 0 and 100000),
  extra_features  text[] not null default '{}' check (extra_features <@ array['templates', 'reminders', 'claude', 'connect']),
  updated_at      timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.plan_requests (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users (id) on delete cascade,
  plan_id      text not null references public.plans (id),
  plan_name    text not null,
  months       integer not null check (months between 1 and 36),
  amount       numeric(14, 2) not null check (amount >= 0),
  method       text not null check (char_length(method) <= 60),
  sender       text not null default '' check (char_length(sender) <= 60),
  trx_id       text not null default '' check (char_length(trx_id) <= 60),
  screenshot   text check (char_length(screenshot) <= 900000),       -- a picture as a data URL
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note  text not null default '' check (char_length(review_note) <= 500), -- the customer reads this
  reviewed_at  timestamptz,
  reviewed_by  uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists plan_requests_status_idx on public.plan_requests (status, created_at desc);
create index if not exists plan_requests_owner_idx on public.plan_requests (owner_id, created_at desc);
-- One request at a time, and one transaction id pays for one package.
create unique index if not exists plan_requests_one_pending on public.plan_requests (owner_id) where status = 'pending';
create unique index if not exists plan_requests_trx on public.plan_requests (upper(trx_id)) where status <> 'rejected' and trx_id <> '';

-- What admins did to a customer's package, and their own notes.
create table if not exists public.plan_events (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists plan_events_owner_idx on public.plan_events (owner_id, created_at desc);

-- Where customers send the money: [{ "name": "bKash", "number": "01…", "kind": "Send Money" }]
create table if not exists public.pay_settings (
  id       integer primary key default 1 check (id = 1),
  methods  jsonb not null default '[]'::jsonb check (jsonb_typeof(methods) = 'array'),
  note     text not null default '' check (char_length(note) <= 500)
);
insert into public.pay_settings (id) values (1) on conflict (id) do nothing;

-- Row Level Security. Nothing here can be written from the browser: the
-- server writes with the service role, after its own checks.
alter table public.admins        enable row level security; -- no policy: server only
alter table public.plan_events   enable row level security; -- no policy: server only
alter table public.plans         enable row level security;
alter table public.subscriptions enable row level security;
alter table public.plan_requests enable row level security;
alter table public.pay_settings  enable row level security;

drop policy if exists "plans: anyone reads" on public.plans;
create policy "plans: anyone reads" on public.plans for select using (true);
drop policy if exists "subscriptions: owner reads" on public.subscriptions;
create policy "subscriptions: owner reads" on public.subscriptions for select using (auth.uid() = owner_id);
drop policy if exists "plan_requests: owner reads" on public.plan_requests;
create policy "plan_requests: owner reads" on public.plan_requests for select using (auth.uid() = owner_id);
drop policy if exists "pay_settings: signed in reads" on public.pay_settings;
create policy "pay_settings: signed in reads" on public.pay_settings for select using (auth.uid() is not null);

-- ---------------------------------------------------------------------
-- What an account may do right now. One place for the rules: the app
-- shows this, and the triggers below enforce it.
-- A "job" is a contract, a proposal without one, or an invoice that
-- belongs to neither, so proposal -> contract -> invoice counts once.
-- Months are counted from the day the package started.
-- ---------------------------------------------------------------------
create or replace function public.plan_access(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s       record;
  v_state text;
  v_from  timestamptz;
  v_used  integer := 0;
begin
  if auth.uid() is not null and auth.uid() <> p_owner then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if exists (select 1 from public.admins a where a.user_id = p_owner) then
    return jsonb_build_object('state', 'active', 'admin', true, 'plan_id', null, 'plan', null, 'ends_at', null,
      'limit', null, 'used', 0, 'features', jsonb_build_array('templates', 'reminders', 'claude', 'connect'));
  end if;

  select sub.*, p.name, p.job_limit, p.features into s
    from public.subscriptions sub join public.plans p on p.id = sub.plan_id
    where sub.owner_id = p_owner;
  if not found then
    return jsonb_build_object('state', 'none', 'admin', false, 'plan_id', null, 'plan', null, 'ends_at', null,
      'limit', 0, 'used', 0, 'features', '[]'::jsonb);
  end if;

  v_state := case when s.paused then 'paused'
                  when s.ends_at is not null and s.ends_at <= now() then 'expired'
                  else 'active' end;
  v_from := s.starts_at + make_interval(months => greatest(0,
    (extract(year from age(now(), s.starts_at)) * 12 + extract(month from age(now(), s.starts_at)))::integer));

  select (select count(*) from public.contracts c where c.owner_id = p_owner and c.created_at >= v_from)
       + (select count(*) from public.proposals q where q.owner_id = p_owner and q.contract_id is null and q.created_at >= v_from)
       + (select count(*) from public.invoices i where i.owner_id = p_owner and i.contract_id is null and i.created_at >= v_from
            and not exists (select 1 from public.proposals q where q.invoice_id = i.id))
    into v_used;

  return jsonb_build_object(
    'state', v_state,
    'admin', false,
    'plan_id', s.plan_id,
    'plan', s.name,
    'ends_at', s.ends_at,
    'limit', s.job_limit + s.extra_jobs, -- null stays null: no limit
    'used', v_used,
    'features', case when v_state = 'active'
      then (select coalesce(jsonb_agg(distinct f), '[]'::jsonb) from unnest(s.features || s.extra_features) f)
      else '[]'::jsonb end);
end;
$$;
revoke all on function public.plan_access(uuid) from public, anon;
grant execute on function public.plan_access(uuid) to authenticated, service_role;

-- Runs on what people save themselves. The server's own writes (a client
-- signing, the advance invoice, Claude) are checked in the app instead, so
-- an ended package never gets in the way of a customer's client.
create or replace function public.check_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a jsonb;
begin
  if auth.uid() is null then
    return new;
  end if;
  a := public.plan_access(new.owner_id);
  if a ->> 'state' <> 'active' then
    raise exception 'plan_required' using errcode = 'P0001';
  end if;
  if tg_argv[0] = 'job' then
    new.created_at := now(); -- the month is counted by this
    if to_jsonb(new) ->> 'contract_id' is null and (a ->> 'used')::integer >= (a ->> 'limit')::integer then
      raise exception 'plan_limit' using errcode = 'P0001';
    end if;
  elsif tg_argv[0] <> 'any' and not a -> 'features' ? tg_argv[0] then
    raise exception 'plan_feature' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists clients_check_plan on public.clients;
create trigger clients_check_plan before insert on public.clients
  for each row execute function public.check_plan('any');
drop trigger if exists contracts_check_plan on public.contracts;
create trigger contracts_check_plan before insert on public.contracts
  for each row execute function public.check_plan('job');
drop trigger if exists proposals_check_plan on public.proposals;
create trigger proposals_check_plan before insert on public.proposals
  for each row execute function public.check_plan('job');
drop trigger if exists invoices_check_plan on public.invoices;
create trigger invoices_check_plan before insert on public.invoices
  for each row execute function public.check_plan('job');
drop trigger if exists contract_templates_check_plan on public.contract_templates;
create trigger contract_templates_check_plan before insert on public.contract_templates
  for each row execute function public.check_plan('templates');
drop trigger if exists api_keys_check_plan on public.api_keys;
create trigger api_keys_check_plan before insert on public.api_keys
  for each row execute function public.check_plan('claude');

-- ---------------------------------------------------------------------
-- For the admin dashboard (service role only)
-- ---------------------------------------------------------------------

-- Every account with its package and how much it is used, newest first.
create or replace function public.admin_customers(p_only uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.joined desc), '[]'::jsonb) from (
    select p.id, p.full_name as name, p.email, p.business_name as business, p.phone,
      p.created_at as joined, u.last_sign_in_at as last_seen,
      public.plan_access(p.id) as access,
      s.starts_at, s.extra_jobs, s.extra_features,
      (select count(*) from public.clients c where c.owner_id = p.id) as clients,
      (select count(*) from public.proposals c where c.owner_id = p.id) as proposals,
      (select count(*) from public.contracts c where c.owner_id = p.id) as contracts,
      (select count(*) from public.invoices c where c.owner_id = p.id) as invoices,
      (select coalesce(sum(r.amount), 0) from public.plan_requests r where r.owner_id = p.id and r.status = 'approved') as paid
    from public.profiles p
      join auth.users u on u.id = p.id
      left join public.subscriptions s on s.owner_id = p.id
    where p_only is null or p.id = p_only
  ) x;
$$;
revoke all on function public.admin_customers(uuid) from public, anon, authenticated;
grant execute on function public.admin_customers(uuid) to service_role;

-- Approves a payment and starts or extends the package in one step.
-- False when someone already dealt with it.
create or replace function public.approve_plan_request(p_id uuid, p_admin uuid, p_ends_at timestamptz)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.plan_requests;
begin
  update public.plan_requests set status = 'approved', reviewed_at = now(), reviewed_by = p_admin
    where id = p_id and status = 'pending' returning * into r;
  if not found then
    return false;
  end if;
  insert into public.subscriptions as s (owner_id, plan_id, starts_at, ends_at)
    values (r.owner_id, r.plan_id, now(), p_ends_at)
  on conflict (owner_id) do update set
    plan_id = excluded.plan_id,
    -- Renewing in time keeps the monthly count; anything else starts a new month.
    starts_at = case when s.plan_id = excluded.plan_id and (s.ends_at is null or s.ends_at > now()) then s.starts_at else now() end,
    ends_at = excluded.ends_at,
    paused = false,
    updated_at = now();
  return true;
end;
$$;
revoke all on function public.approve_plan_request(uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.approve_plan_request(uuid, uuid, timestamptz) to service_role;

notify pgrst, 'reload schema';
