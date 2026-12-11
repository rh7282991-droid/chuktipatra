# Chuktipatra (চুক্তিপত্র) — handoff from the earlier session

Carried over on 2026-12-11 from the session "বাংলাদেশি ফ্রিল্যান্সার চুক্তি MVP".

## Stack
Next.js 16 App Router (Turbopack), React 19, TypeScript, Supabase, Tailwind v4,
@react-pdf/renderer, zod 4, @modelcontextprotocol/sdk. Dev server: `.claude/launch.json`, port 3000.
Supabase project: `rsxxubotacnavyxagilf`. Migrations are in `supabase/migrations/` (up to 0006_invoices + reminders).

## Built so far
- Email signup/login (email confirmation turned OFF for testing — turn it back on in Supabase before launch).
- Clients, contracts, pipeline, tasks, dashboard, settings (CRM layout, Bangla/English UI).
- Free-form contract designer (blocks: heading, text, list, table, image, divider, spacer, signatures; many Bangla + Latin fonts).
- Client signing by link, including signing with a camera photo of a signature; signed-contract PDF.
- 6 ready-made premium templates (emerald, midnight, minimal, royal, bangla, creative) + picker on /contracts/new.
- MCP server so Claude can create contracts (`ckp_` API keys from Settings; tools incl. `list_templates`, `create_contract`).
- Invoices + payment tracking (INV-0001 numbering, paid/unpaid/overdue, public share link `/i/...`, print view).
- Automatic invoice reminder emails (3 days before due, then 1/7/14 days late) — TEST MODE: no email provider yet.

## Open / next
- Email: add a Resend key and `EMAIL_FROM` to `.env.local` yourself, then test a real reminder.
- Suggested roadmap: proposal → contract, agency teams, WhatsApp sharing/notifications, pricing plans.
- Legal: check e-signature validity in Bangladesh (ICT Act) before selling.
- Revoke any test API keys made in Settings.
