-- =====================================================================
-- How often, and when last, the client opened a proposal or an invoice.
-- viewed_at stays the first open. Opens within 30 minutes of the last one
-- (a refresh, coming back to the tab) count as the same visit.
-- Run in Supabase Dashboard → SQL Editor after 0012.
-- =====================================================================

alter table public.proposals
  add column if not exists view_count integer not null default 0 check (view_count >= 0),
  add column if not exists last_viewed_at timestamptz;

alter table public.invoices
  add column if not exists view_count integer not null default 0 check (view_count >= 0),
  add column if not exists last_viewed_at timestamptz;

-- Links opened before this: we know of one open.
update public.proposals set view_count = 1, last_viewed_at = viewed_at where viewed_at is not null and view_count = 0;
update public.invoices set view_count = 1, last_viewed_at = viewed_at where viewed_at is not null and view_count = 0;

-- Called by the server only (service role), after it has checked that the
-- visitor is not the freelancer. One statement, so two opens at once both count.
create or replace function public.record_view(p_kind text, p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_kind = 'proposal' then
    update public.proposals set
      view_count = view_count + case when last_viewed_at is null or last_viewed_at < now() - interval '30 minutes' then 1 else 0 end,
      viewed_at = coalesce(viewed_at, now()),
      last_viewed_at = now()
    where id = p_id and status <> 'draft';
  elsif p_kind = 'invoice' then
    update public.invoices set
      view_count = view_count + case when last_viewed_at is null or last_viewed_at < now() - interval '30 minutes' then 1 else 0 end,
      viewed_at = coalesce(viewed_at, now()),
      last_viewed_at = now()
    where id = p_id;
  end if;
end;
$$;

revoke all on function public.record_view(text, uuid) from public, anon, authenticated;
grant execute on function public.record_view(text, uuid) to service_role;

notify pgrst, 'reload schema';
