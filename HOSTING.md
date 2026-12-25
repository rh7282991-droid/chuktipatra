# হোস্টিং গাইড

একই কোড চার জায়গায় চলে। যেকোনো একটা বেছে নিন।

## আগে যা লাগবে: সেটিংস (environment variables)

| নাম | লাগবেই? | কী |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | হ্যাঁ | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | হ্যাঁ | একই জায়গায় |
| `SUPABASE_SERVICE_ROLE_KEY` | হ্যাঁ, **গোপন** | একই জায়গায় |
| `NEXT_PUBLIC_SITE_URL` | হ্যাঁ | সাইটের আসল ঠিকানা, যেমন `https://app.example.com` |
| `CRON_SECRET` | রিমাইন্ডারের জন্য, **গোপন** | নিজের বানানো ১৬ বা তার বেশি এলোমেলো অক্ষর |
| `RESEND_API_KEY`, `EMAIL_FROM` | রিমাইন্ডার ইমেইলের জন্য | resend.com |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | ঐচ্ছিক | openrouter.ai |

সব ঠিকমতো বসেছে কি না দেখতে সাইট চালুর পর `/api/health` খুলুন।
`{"ok":true}` মানে ঠিক আছে; না হলে কোন নামটা বাকি, সেটা লেখা থাকবে।

**ঠিকানা বদলালে Supabase-এও বদলান:** Authentication → URL Configuration-এ
Site URL-এ নতুন ঠিকানা, আর Redirect URLs-এ `https://আপনার-ঠিকানা/auth/confirm`।
না বদলালে ইমেইলের লিংক আর Google লগইন কাজ করবে না।

## ১. Cloudflare Workers

GitHub থেকে (সহজ, আর প্রতি push-এ নিজে থেকে আপডেট হয়):

1. Cloudflare dashboard → Workers & Pages → Create → GitHub repo বেছে নিন।
   Worker-এর নাম দিন `chuktipatra` (`wrangler.jsonc`-এর নামের সাথে মিলতে হবে)।
2. Build command: `npm run cf:build`
   Deploy command: `npx wrangler deploy`
3. Worker → Settings → Variables and Secrets-এ ওপরের সেটিংসগুলো দিন। গোপনগুলো **Secret** হিসেবে।
4. Settings → Domains & Routes-এ নিজের ডোমেইন যোগ করুন, আর `NEXT_PUBLIC_SITE_URL`-এ সেটাই দিন।

নিজের কম্পিউটার থেকেও হয়: `npx wrangler login`, তারপর `npm run cf:deploy`।
এতে `.env.local`-এর মানগুলোও Worker-এর ভেতরে যায় (dashboard-এর মান থাকলে সেটাই চলে),
তাই GitHub-এর পথটাই ভালো।

লোকালে Cloudflare-এর মতো করে দেখতে: `npm run cf:preview`।

- রিমাইন্ডার প্রতিদিন বাংলাদেশ সময় সকাল ১০টায় নিজে থেকেই চলে (`wrangler.jsonc` → `triggers`)।
- PDF বানাতে কিছুটা CPU লাগে। ফ্রি প্ল্যানে প্রতি অনুরোধে CPU সময় খুব কম, তাই আসল গ্রাহকের জন্য
  Workers Paid প্ল্যান ধরে নিন। Cloudflare-এর limits পেজে বর্তমান সীমা দেখে নিন।

## ২. VPS (Docker)

Docker থাকা যেকোনো Linux সার্ভারে। HTTPS সার্টিফিকেট আর রিমাইন্ডার এর ভেতরেই আছে।

1. ডোমেইনের DNS-এ A record দিয়ে সার্ভারের IP বসান। Firewall-এ 80 আর 443 খুলুন।
2. সার্ভারে:

   ```
   git clone <repo-র ঠিকানা> chuktipatra
   cd chuktipatra
   cp .env.example .env
   nano .env
   docker compose up -d --build
   ```

   `.env`-এ ওপরের সেটিংস, আর `DOMAIN=app.example.com` (https:// ছাড়া) দিন।
3. আপডেট: `git pull`, তারপর `docker compose up -d --build`।

সার্ভার যদি Cloudflare-এর কমলা মেঘের (proxy) পেছনে থাকে, `.env`-এ `CLIENT_IP_HEADER=cf-connecting-ip` দিন।
না দিলে স্বাক্ষরের প্রমাণে ক্লায়েন্টের বদলে Cloudflare-এর IP বসবে।

## ৩. Docker ছাড়া যেকোনো Node সার্ভার

Node 22 বা নতুন লাগবে।

```
npm ci
npm run build
npm start
```

- সামনে Nginx বা Caddy দিয়ে HTTPS দিন। এই header-গুলো পাঠাতে হবে: `Host`, `X-Forwarded-Proto`, `X-Forwarded-For`।
- সার্ভার চালু রাখতে pm2 বা systemd ব্যবহার করুন।
- রিমাইন্ডারের জন্য দিনে একবার cron চালান:

  ```
  0 4 * * * curl -fsS -H "Authorization: Bearer CRON_SECRET-এর-মান" https://app.example.com/api/cron/reminders
  ```

## ৪. Vercel

যেমন ছিল তেমনই চলে। আলাদা কিছু লাগে না; রিমাইন্ডার `vercel.json` থেকে চলে।

`vercel.json`-এর `regions` হলো সার্ভার কোথায় চলবে। ডাটাবেস সিঙ্গাপুরে, তাই এটাও `sin1`; দূরে হলে প্রতিটা পেজ স্লো হয়।
Supabase অন্য জায়গায় নিলে এটাও বদলান।

## একের বেশি Supabase

একজন কাস্টমারের লগইন আর সব ডাটা একটা প্রজেক্টেই থাকে। নতুন কাস্টমার নিজে থেকেই সবচেয়ে খালি প্রজেক্টে যান।
কোনটা কতটা ভরেছে, `/admin/databases`-এ দেখা যায়।

1. নতুন Supabase প্রজেক্ট খুলে `supabase/migrations/`-এর সব ফাইল নম্বর ধরে চালান।
2. Authentication সেটিংস প্রথমটার মতো করে দিন: Site URL, Redirect URLs, Confirm email, ইমেইলের template আর SMTP।
   Google চালু থাকলে নতুন প্রজেক্টেও চালু করুন, আর Google Console-এ তার callback ঠিকানাটাও যোগ করুন।
3. হোস্টিংয়ে `SUPABASE_2_URL`, `SUPABASE_2_ANON_KEY`, `SUPABASE_2_SERVICE_ROLE_KEY` দিন (পরেরটার জন্য 3, এভাবে 9 পর্যন্ত)।
   প্ল্যানের লিমিট ৫০০ MB না হলে `SUPABASE_2_LIMIT_MB`-ও দিন। তারপর আবার deploy।

- কাস্টমার আছে এমন প্রজেক্ট বাদ দেবেন না, নম্বরও বদলাবেন না।
- পরে নতুন migration এলে **সব** প্রজেক্টে চালাতে হবে।
- ফ্রি প্ল্যানে একজন ২টা চালু প্রজেক্ট রাখতে পারেন, আর এক সপ্তাহ ব্যবহার না হলে প্রজেক্ট থেমে যায়।

## মনে রাখবেন

- রিমাইন্ডার **একটা** জায়গা থেকেই চালান। দুই হোস্ট একসাথে চালু রাখলে পুরনোটার `CRON_SECRET` মুছে দিন।
- `next`, `@react-pdf/renderer` বা `@opennextjs/cloudflare` আপডেট করলে push-এর আগে
  `npm run cf:preview` দিয়ে লগইন আর একটা PDF দেখে নিন।
