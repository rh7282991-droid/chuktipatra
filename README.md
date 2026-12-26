# চুক্তিপত্র (Chuktipatra) — MVP

বাংলাদেশি ফ্রিল্যান্সারদের জন্য চুক্তি তৈরি ও অনলাইনে সাইন করানোর ওয়েব অ্যাপ।
Next.js 16 (App Router) + TypeScript, Supabase (Auth + Postgres), Tailwind v4, সার্ভারে PDF (@react-pdf/renderer), OpenRouter (LLM)।

## কীভাবে কাজ করে

1. ফ্রিল্যান্সার ইমেইল/পাসওয়ার্ড দিয়ে সাইন আপ ও লগইন করে।
2. `/contracts/new` ফর্ম পূরণ করে (বাংলা বা ইংরেজিতে)।
3. সার্ভার একটা **নির্দিষ্ট ইংরেজি টেমপ্লেট** (`src/lib/contract/template.ts`) পূরণ করে:
   - নাম, ইমেইল, টাকা, মুদ্রা, তারিখ, রিভিশন — **কোড** সরাসরি বসায় (LLM সংখ্যা বদলাতে পারে না)।
   - কাজের পরিধি, ডেলিভারেবল, মাইলস্টোনের নাম, পেমেন্ট ও দেরির শর্ত — **LLM (OpenRouter)** শুধু এই ফাঁকাগুলোর জন্য
     JSON ফেরত দেয় (structured output)। টেমপ্লেটের বাকি ধারা LLM দেখেও না।
   - `OPENROUTER_API_KEY` না থাকলে বা কল ব্যর্থ হলে উত্তরগুলো সরাসরি বসানো হয় এবং পেজে সতর্কবার্তা দেখায়।
4. ফ্রিল্যান্সার চুক্তি এডিট করে, নিজের নাম টাইপ করে সাইন করে → ইউনিক লিংক (`/sign/<token>`) তৈরি হয়।
   লিংক কপি বা "ইমেইলে পাঠান" (mailto) বাটন দিয়ে ক্লায়েন্টকে পাঠায়। পাঠানোর পর চুক্তি লক হয়ে যায়।
5. ক্লায়েন্ট অ্যাকাউন্ট ছাড়া লিংক খোলে, নাম টাইপ করে "Sign" চাপে। নাম, সময় (UTC), IP, user agent
   আর চুক্তির টেক্সটের SHA-256 হ্যাশ `signatures` টেবিলে সেভ হয়।
6. সাইনের পর দুই পক্ষই PDF ডাউনলোড করতে পারে (চুক্তি + সাইনের প্রমাণ)।
7. `/dashboard`-এ সব চুক্তি ও অবস্থা: ড্রাফট / পাঠানো হয়েছে / সাইন হয়েছে।

## ডাটাবেস স্কিমা (`supabase/migrations/0001_init.sql`)

| টেবিল | মূল কলাম | নোট |
|---|---|---|
| `profiles` | `id` (= auth.users.id), `full_name`, `email` | সাইন আপের সময় trigger দিয়ে নিজে থেকে তৈরি হয় |
| `contracts` | `owner_id`, `status` (draft/sent/signed), ফর্মের সব উত্তর, `milestones` (jsonb), `content` (পূরণ করা চুক্তি), `llm_filled`, `share_token` (unique), `sent_at`, `signed_at` | RLS: শুধু মালিক দেখতে পারে; এডিট/ডিলিট শুধু ড্রাফট অবস্থায় |
| `signatures` | `contract_id`, `party` (freelancer/client), `signer_name`, `signer_email`, `ip_address`, `user_agent`, `content_hash`, `signed_at` | `unique(contract_id, party)` — দুবার সাইন হয় না। শুধু সার্ভার (service role) লেখে |

ক্লায়েন্টের কোনো অ্যাকাউন্ট নেই, তাই সাইন পেজ সার্ভারে service-role key দিয়ে `share_token` মিলিয়ে চুক্তি খোঁজে;
ব্রাউজার কখনো সরাসরি টেবিল ছোঁয় না। ড্রাফট কখনো লিংকে দেখা যায় না।

## প্যাকেজ ও অ্যাডমিন (`supabase/migrations/0015_plans.sql`)

- কাস্টমার `/plan` পেজে টাকা পাঠিয়ে ট্রানজেকশন আইডি আর স্ক্রিনশট দেন। অ্যাডমিন `/admin`-এ মিলিয়ে অ্যাপ্রুভ করলে প্যাকেজ চালু হয়।
- যার প্যাকেজ নেই বা মেয়াদ শেষ, সে নিজে থেকেই ফ্রি প্যাকেজে থাকে: মোট ৩টা ক্লায়েন্ট (`0018_free_plan.sql`)। লিমিট `/admin/plans`-এ বদলানো যায়।
- কে কী করতে পারবে তার নিয়ম এক জায়গায়: ডাটাবেসের `plan_access()`। অ্যাপ সেটা দেখায়, trigger সেটা আটকায়।
- প্রথম অ্যাডমিন (একবার, SQL Editor-এ, নিজের ইমেইল দিয়ে):

  ```sql
  insert into public.admins (user_id) select id from auth.users where email = 'YOU@EXAMPLE.COM';
  ```

## ফোল্ডার স্ট্রাকচার

```
supabase/migrations/0001_init.sql   ডাটাবেস স্কিমা + RLS
public/fonts/doc/                   পেজ আর PDF-এর ফন্ট (OFL)
cloudflare/, wrangler.jsonc         Cloudflare Workers
Dockerfile, docker-compose.yml      VPS
src/
  proxy.ts                          সেশন রিফ্রেশ + লগইন ছাড়া /dashboard, /contracts বন্ধ
  app/
    layout.tsx, page.tsx            হেডার, ভাষা বদল, ল্যান্ডিং পেজ
    (auth)/login, (auth)/signup     লগইন / সাইন আপ
    auth/confirm/route.ts           ইমেইল কনফার্মেশন লিংক
    dashboard/page.tsx              চুক্তির তালিকা ও অবস্থা
    contracts/new/page.tsx          নতুন চুক্তির ফর্ম
    contracts/[id]/page.tsx         প্রিভিউ, এডিট, সাইন করে পাঠানো, লিংক, প্রমাণ
    contracts/[id]/pdf/route.ts     ফ্রিল্যান্সারের PDF
    sign/[token]/page.tsx           ক্লায়েন্টের পাবলিক সাইন পেজ
    sign/[token]/pdf/route.ts       ক্লায়েন্টের PDF
    actions/                        Server Actions: auth, contracts, sign, lang
  components/                       ফর্ম, এডিটর, সাইন ফর্ম, ব্যাজ ইত্যাদি
  lib/
    contract/template.ts            নির্দিষ্ট ইংরেজি টেমপ্লেট (v1)
    contract/fill.ts                OpenRouter দিয়ে ফাঁকা পূরণ + fallback
    contract/validation.ts          zod দিয়ে ফর্ম যাচাই
    contract/blocks.ts              চুক্তির টেক্সট → ওয়েব/PDF ব্লক
    pdf/contract-pdf.tsx            সার্ভারে PDF তৈরি
    supabase/{server,admin,middleware}.ts
    i18n.ts                         বাংলা/ইংরেজি টেক্সট (cookie দিয়ে)
    signing.ts                      টোকেন, হ্যাশ, IP
```

## সেটআপ

1. [supabase.com](https://supabase.com)-এ একটা প্রজেক্ট খুলুন।
2. SQL Editor-এ `supabase/migrations/`-এর সব ফাইল নম্বর ধরে একে একে চালান।
3. Authentication → URL Configuration-এ Site URL দিন (যেমন `http://localhost:3000`) এবং
   Redirect URLs-এ `http://localhost:3000/auth/confirm` যোগ করুন।
   - লোকাল টেস্টে দ্রুত চাইলে Authentication → Providers → Email-এ "Confirm email" বন্ধ রাখতে পারেন।
4. `.env.example` কপি করে `.env.local` বানান ও মান বসান।
   LLM-এর জন্য OpenRouter key `OPENROUTER_API_KEY`-তে দিন (খালি রাখলে LLM ছাড়া চলে)।
5. চালান:

   ```
   npm install
   npm run dev
   ```

   তারপর <http://localhost:3000> খুলুন।

## হোস্টিং

Cloudflare, VPS (Docker), সাধারণ Node সার্ভার বা Vercel: ধাপগুলো [HOSTING.md](HOSTING.md)-এ।

## LLM সেটিংস (OpenRouter)

`src/lib/contract/fill.ts` OpenRouter-এর chat completions API ডাকে (আলাদা SDK লাগে না)।
- `OPENROUTER_API_KEY` — [openrouter.ai/keys](https://openrouter.ai/keys) থেকে।
- `OPENROUTER_MODEL` — ঐচ্ছিক; ডিফল্ট `anthropic/claude-opus-5.5`। যেকোনো OpenRouter মডেল আইডি দিতে পারেন
  (সস্তা চাইলে যেমন `anthropic/claude-haiku-5.5`)। মডেলটা structured output সমর্থন করলে ভালো।
- উত্তর JSON schema দিয়ে চাওয়া হয় এবং zod দিয়ে যাচাই হয়; ভুল এলে বা কল ব্যর্থ হলে উত্তরগুলো সরাসরি বসে।

## এখন যা নেই (ইচ্ছাকৃত)

ইনভয়েস, পেমেন্ট, মাইলস্টোন রিমাইন্ডার, টিম ফিচার, অ্যাপ থেকে স্বয়ংক্রিয় ইমেইল পাঠানো (এখন mailto/কপি লিংক),
পাঠানোর পর চুক্তি আবার ড্রাফটে ফেরানো।

> টেমপ্লেটটা একটা সাধারণ শুরু মাত্র; ব্যবহার করার আগে একজন আইনজীবীকে দিয়ে দেখিয়ে নিন।
