-- =====================================================================
-- Free-form contract designer: the freelancer designs the whole document.
-- Run in Supabase Dashboard → SQL Editor after 0003.
-- =====================================================================

-- The designed document (blocks + styles) as JSON. Null on template contracts.
alter table public.contracts
  add column if not exists doc jsonb
    check (doc is null or (jsonb_typeof(doc) = 'object' and pg_column_size(doc) <= 4000000));

-- Designed contracts have no fixed deadline field.
alter table public.contracts alter column deadline drop not null;

notify pgrst, 'reload schema';
