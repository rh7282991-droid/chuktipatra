-- =====================================================================
-- A free package: 3 clients, no monthly limit, no end.
--   plans.client_limit : how many clients the account may have in all
-- Whoever has no package, or whose package has ended, is on the free one
-- by itself: the active package with the price 0. Switch it off in
-- /admin/plans and everything is as it was before.
-- Safe to run twice. Run in SQL Editor after 0015, in every project.
-- =====================================================================

alter table public.plans add column if not exists client_limit integer check (client_limit > 0); -- null = no limit

insert into public.plans (id, name, tagline, price, job_limit, client_limit, features, points, sort) values
  ('free', 'ফ্রি', 'নতুন শুরু করেছেন, ক্লায়েন্ট অল্প।', 0, null, 3, '{}',
   array['৩টা ক্লায়েন্ট', 'প্রপোজাল, কন্ট্রাক্ট, ইনভয়েস', 'মোবাইলে সাইন', 'PDF ডাউনলোড'], 0)
on conflict (id) do nothing;

-- The rules from 0015, now with the free package and the number of clients.
create or replace function public.plan_access(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s         public.subscriptions;
  p         public.plans;
  v_state   text := 'none';
  v_ended   boolean := false;
  v_start   timestamptz;
  v_from    timestamptz;
  v_used    integer;
  v_clients integer;
begin
  if auth.uid() is not null and auth.uid() <> p_owner then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if exists (select 1 from public.admins a where a.user_id = p_owner) then
    return jsonb_build_object('state', 'active', 'admin', true, 'plan_id', null, 'plan', null, 'ends_at', null,
      'limit', null, 'used', 0, 'client_limit', null, 'clients', 0, 'free', false, 'ended', false,
      'features', jsonb_build_array('templates', 'reminders', 'claude'));
  end if;

  select * into s from public.subscriptions sub where sub.owner_id = p_owner;
  if found then
    select * into p from public.plans x where x.id = s.plan_id;
    v_start := s.starts_at;
    v_state := case when s.paused then 'paused'
                    when s.ends_at is not null and s.ends_at <= now() then 'expired'
                    else 'active' end;
  end if;

  if v_state in ('none', 'expired') then
    v_ended := v_state = 'expired';
    select * into p from public.plans x where x.price = 0 and x.active order by x.sort, x.id limit 1;
    if found then
      v_state := 'active';
      -- What an admin added belonged to the package that ended.
      s.ends_at := null;
      s.extra_jobs := 0;
      s.extra_features := '{}';
      v_start := coalesce(v_start, (select pr.created_at from public.profiles pr where pr.id = p_owner), now());
    elsif v_ended then
      select * into p from public.plans x where x.id = s.plan_id;
    else
      return jsonb_build_object('state', 'none', 'admin', false, 'plan_id', null, 'plan', null, 'ends_at', null,
        'limit', 0, 'used', 0, 'client_limit', null, 'clients', 0, 'free', false, 'ended', false, 'features', '[]'::jsonb);
    end if;
  end if;

  v_from := v_start + make_interval(months => greatest(0,
    (extract(year from age(now(), v_start)) * 12 + extract(month from age(now(), v_start)))::integer));

  select (select count(*) from public.contracts c where c.owner_id = p_owner and c.created_at >= v_from)
       + (select count(*) from public.proposals q where q.owner_id = p_owner and q.contract_id is null and q.created_at >= v_from)
       + (select count(*) from public.invoices i where i.owner_id = p_owner and i.contract_id is null and i.created_at >= v_from
            and not exists (select 1 from public.proposals q where q.invoice_id = i.id))
    into v_used;
  select count(*) into v_clients from public.clients c where c.owner_id = p_owner;

  return jsonb_build_object(
    'state', v_state,
    'admin', false,
    'plan_id', p.id,
    'plan', p.name,
    'free', p.price = 0,
    'ended', v_ended,
    'ends_at', s.ends_at,
    'limit', p.job_limit + coalesce(s.extra_jobs, 0), -- null stays null: no limit
    'used', v_used,
    'client_limit', p.client_limit,
    'clients', v_clients,
    'features', case when v_state = 'active'
      then (select coalesce(jsonb_agg(distinct f), '[]'::jsonb) from unnest(p.features || coalesce(s.extra_features, '{}')) f)
      else '[]'::jsonb end);
end;
$$;
revoke all on function public.plan_access(uuid) from public, anon;
grant execute on function public.plan_access(uuid) to authenticated, service_role;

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
  elsif tg_argv[0] = 'client' then
    if (a ->> 'clients')::integer >= (a ->> 'client_limit')::integer then
      raise exception 'plan_clients' using errcode = 'P0001';
    end if;
  elsif tg_argv[0] <> 'any' and not a -> 'features' ? tg_argv[0] then
    raise exception 'plan_feature' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists clients_check_plan on public.clients;
create trigger clients_check_plan before insert on public.clients
  for each row execute function public.check_plan('client');

notify pgrst, 'reload schema';
