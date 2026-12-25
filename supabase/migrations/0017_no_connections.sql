-- =====================================================================
-- Customers no longer connect their own Supabase or CRM: takes away what
-- 0016 made for that (db_size() stays) and the line in the price list.
-- Safe to run twice. Run in SQL Editor after 0016, in every project.
-- =====================================================================

drop trigger if exists clients_queue_sync on public.clients;
drop trigger if exists proposals_queue_sync on public.proposals;
drop trigger if exists contracts_queue_sync on public.contracts;
drop trigger if exists invoices_queue_sync on public.invoices;
drop function if exists public.queue_sync();
drop function if exists public.queue_all(uuid, text);
drop function if exists public.claim_sync(uuid, integer);
drop table if exists public.sync_queue;
drop table if exists public.connections;

update public.plans set
  features = array_remove(features, 'connect'),
  points = array_remove(array_remove(points, 'নিজের Supabase বা CRM কানেক্ট করা'), 'নিজের CRM কানেক্ট করা');
update public.subscriptions set extra_features = array_remove(extra_features, 'connect') where 'connect' = any (extra_features);

notify pgrst, 'reload schema';
