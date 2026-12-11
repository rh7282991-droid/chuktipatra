-- =====================================================================
-- Automatic email reminders for unpaid invoices.
-- A daily job (/api/cron/reminders) emails the client:
--   3 days before the due date, then 1, 7 and 14 days after it.
-- Every email (automatic or sent by hand) is recorded here, so no
-- reminder goes out twice. Run in Supabase → SQL Editor after 0006.
-- =====================================================================

alter table public.invoices
  add column if not exists auto_remind boolean not null default true;

create table if not exists public.invoice_reminders (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  owner_id    uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('before_due', 'overdue_1', 'overdue_7', 'overdue_14', 'manual')),
  sent_to     text not null check (char_length(sent_to) <= 320),
  -- sent: delivered to the email service; failed: it refused;
  -- test: no email service configured yet, nothing was sent
  status      text not null check (status in ('sent', 'failed', 'test')),
  error       text not null default '' check (char_length(error) <= 500),
  created_at  timestamptz not null default now()
);

-- One automatic email of each kind per invoice (manual ones may repeat).
create unique index if not exists invoice_reminders_once
  on public.invoice_reminders (invoice_id, kind)
  where kind <> 'manual' and status <> 'failed';
create index if not exists invoice_reminders_invoice_idx
  on public.invoice_reminders (invoice_id, created_at desc);

alter table public.invoice_reminders enable row level security;

drop policy if exists "invoice_reminders: owner reads" on public.invoice_reminders;
create policy "invoice_reminders: owner reads" on public.invoice_reminders
  for select using (auth.uid() = owner_id);

drop policy if exists "invoice_reminders: owner creates" on public.invoice_reminders;
create policy "invoice_reminders: owner creates" on public.invoice_reminders
  for insert with check (
    auth.uid() = owner_id
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.owner_id = auth.uid())
  );

notify pgrst, 'reload schema';
