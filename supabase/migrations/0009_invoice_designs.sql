-- =====================================================================
-- Designed invoices: an invoice can have its own free-form design (doc),
-- and saved templates now say whether they are for contracts or invoices.
-- Run in Supabase Dashboard → SQL Editor after 0008.
-- =====================================================================

alter table public.invoices add column if not exists doc jsonb;

alter table public.contract_templates
  add column if not exists kind text not null default 'contract';

alter table public.contract_templates drop constraint if exists contract_templates_kind_check;
alter table public.contract_templates
  add constraint contract_templates_kind_check check (kind in ('contract', 'invoice'));

-- Names are unique per kind: "Classic" can be both a contract and an invoice template.
alter table public.contract_templates drop constraint if exists contract_templates_owner_id_name_key;
alter table public.contract_templates drop constraint if exists contract_templates_owner_kind_name_key;
alter table public.contract_templates
  add constraint contract_templates_owner_kind_name_key unique (owner_id, kind, name);

notify pgrst, 'reload schema';
