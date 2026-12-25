-- =====================================================================
-- 1. A customer's own Supabase or CRM: every client, proposal, contract
--    and invoice is copied there when it changes. Triggers put the change
--    in sync_queue; the server sends it on (src/lib/connections.ts).
-- 2. db_size(): how full this database is. With more than one Supabase
--    project, new accounts go to the emptiest one.
-- Safe to run twice. Run in SQL Editor after 0015, in every project.
-- =====================================================================

create table if not exists public.connections (
  owner_id     uuid not null references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('supabase', 'webhook')),
  url          text not null check (char_length(url) between 10 and 2000),
  secret       text not null,            -- encrypted by the server
  active       boolean not null default true,
  last_ok_at   timestamptz,
  last_error   text not null default '' check (char_length(last_error) <= 300),
  created_at   timestamptz not null default now(),
  primary key (owner_id, kind)
);

-- One line per changed document: only its latest state matters.
create table if not exists public.sync_queue (
  owner_id  uuid not null,
  kind      text not null,
  entity    text not null check (entity in ('clients', 'proposals', 'contracts', 'invoices')),
  row_id    uuid not null,
  rev       uuid not null default gen_random_uuid(), -- changes with every edit
  tries     integer not null default 0,
  next_at   timestamptz not null default now(),
  primary key (owner_id, kind, entity, row_id),
  foreign key (owner_id, kind) references public.connections (owner_id, kind) on delete cascade
);
create index if not exists sync_queue_next_idx on public.sync_queue (next_at);

-- No policies: only the server reads or writes these.
alter table public.connections enable row level security;
alter table public.sync_queue  enable row level security;

create or replace function public.queue_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row  jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_skip text[] := array['view_count', 'last_viewed_at', 'updated_at'];
begin
  -- A client opening the link again is not a change worth sending.
  if tg_op = 'UPDATE' and to_jsonb(new) - v_skip = to_jsonb(old) - v_skip then
    return null;
  end if;
  insert into public.sync_queue as q (owner_id, kind, entity, row_id)
    select c.owner_id, c.kind, tg_table_name, (v_row ->> 'id')::uuid
      from public.connections c
      where c.owner_id = (v_row ->> 'owner_id')::uuid and c.active
  on conflict (owner_id, kind, entity, row_id) do update
    set rev = gen_random_uuid(), tries = 0, next_at = now();
  return null;
end;
$$;
revoke all on function public.queue_sync() from public, anon, authenticated;

drop trigger if exists clients_queue_sync on public.clients;
create trigger clients_queue_sync after insert or update or delete on public.clients
  for each row execute function public.queue_sync();
drop trigger if exists proposals_queue_sync on public.proposals;
create trigger proposals_queue_sync after insert or update or delete on public.proposals
  for each row execute function public.queue_sync();
drop trigger if exists contracts_queue_sync on public.contracts;
create trigger contracts_queue_sync after insert or update or delete on public.contracts
  for each row execute function public.queue_sync();
drop trigger if exists invoices_queue_sync on public.invoices;
create trigger invoices_queue_sync after insert or update or delete on public.invoices
  for each row execute function public.queue_sync();

-- Everything made so far, for a new connection or a fresh copy.
create or replace function public.queue_all(p_owner uuid, p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.sync_queue as q (owner_id, kind, entity, row_id)
    select p_owner, p_kind, x.entity, x.id from (
      select 'clients' as entity, id from public.clients where owner_id = p_owner
      union all select 'proposals', id from public.proposals where owner_id = p_owner
      union all select 'contracts', id from public.contracts where owner_id = p_owner
      union all select 'invoices', id from public.invoices where owner_id = p_owner
    ) x
    where exists (select 1 from public.connections c where c.owner_id = p_owner and c.kind = p_kind)
  on conflict (owner_id, kind, entity, row_id) do update
    set rev = gen_random_uuid(), tries = 0, next_at = now();
$$;
revoke all on function public.queue_all(uuid, text) from public, anon, authenticated;
grant execute on function public.queue_all(uuid, text) to service_role;

-- Takes the next lines to send and holds them for two minutes, so two
-- servers never send the same one. A line that is not deleted comes back.
create or replace function public.claim_sync(p_owner uuid, p_limit integer)
returns setof public.sync_queue
language sql
security definer
set search_path = ''
as $$
  update public.sync_queue q
    set next_at = now() + interval '2 minutes', tries = q.tries + 1
    from (
      select s.owner_id, s.kind, s.entity, s.row_id
        from public.sync_queue s
        join public.connections c on c.owner_id = s.owner_id and c.kind = s.kind and c.active
        where s.owner_id = p_owner and s.next_at <= now()
        order by s.next_at
        limit p_limit
        for update of s skip locked
    ) d
    where q.owner_id = d.owner_id and q.kind = d.kind and q.entity = d.entity and q.row_id = d.row_id
    returning q.*;
$$;
revoke all on function public.claim_sync(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_sync(uuid, integer) to service_role;

create or replace function public.db_size()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'accounts', (select count(*) from public.profiles));
$$;
revoke all on function public.db_size() from public, anon, authenticated;
grant execute on function public.db_size() to service_role;

notify pgrst, 'reload schema';
