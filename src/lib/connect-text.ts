/** Words for connecting your own Supabase or CRM. Bangla only, like plan-text.ts. */
export const connectText = {
  tab: "কানেকশন",
  off: "কানেক্ট করা নেই",
  on: "কানেক্ট করা আছে",
  note: "নিজের Supabase বা CRM",
  intro: "ক্লায়েন্ট, প্রপোজাল, চুক্তি বা ইনভয়েসে কিছু বদলালে সেটার কপি আপনার জায়গায় চলে যাবে। আসল ডাটা চুক্তিপত্রেই থাকবে। ওখানে কিছু বদলালে সেটা এখানে আসবে না।",
  supabase: {
    title: "নিজের Supabase",
    sub: "সব ডাটার একটা কপি আপনার নিজের ডাটাবেসে থাকবে।",
    step1: "আপনার Supabase প্রজেক্টের SQL Editor-এ এটা একবার চালান",
    step2: "Project Settings থেকে URL আর secret key এনে এখানে দিন",
    url: "Project URL",
    key: "Secret key",
    keyHelp: "sb_secret_ দিয়ে শুরু, বা পুরোনো service_role key। এটা লক করে রাখা হয়, পরে আর দেখানো হয় না।",
  },
  webhook: {
    title: "নিজের CRM",
    sub: "যে CRM বা অ্যাপ webhook লিংক দেয়, সেটাই চলবে। না দিলে মাঝখানে Zapier, Make বা n8n ব্যবহার করুন।",
    url: "Webhook লিংক",
    urlHelp: "এখন থেকে যা বানাবেন বা বদলাবেন, এই লিংকে যাবে।",
    signing: "Signing key",
    signingHelp: "ডেভেলপারের জন্য: মেসেজটা আসলেই চুক্তিপত্র থেকে এসেছে কি না, এটা দিয়ে মেলানো যায় (X-Chuktipatra-Signature)।",
  },
  copy: "কপি",
  copied: "কপি হয়েছে",
  connect: "কানেক্ট করুন",
  connecting: "চেক করা হচ্ছে…",
  disconnect: "কানেকশন বাদ দিন",
  disconnectSure: "কানেকশনটা বাদ দেবেন? যা চলে গেছে তা ওখানেই থাকবে, নতুন কিছু আর যাবে না।",
  again: "সব আবার পাঠান",
  againSure: "এখন পর্যন্ত যা আছে, সব আবার পাঠাবেন?",
  last: "শেষ পাঠানো হয়েছে {date}",
  never: "এখনো কিছু পাঠানো হয়নি",
  waiting: "{n}টা পাঠানো বাকি",
  locked: "এটা বড় প্যাকেজের সুবিধা",
  lockedText: "প্যাকেজ নিলে নিজের Supabase বা CRM কানেক্ট করতে পারবেন।",
  lockedKept: "আপনার কানেকশন সেভ করা আছে। প্যাকেজ চালু হলে আবার পাঠানো শুরু হবে।",
  seePlans: "প্যাকেজ দেখুন",
  problems: {
    url: "লিংকটা ঠিক নেই। পুরো https:// লিংকটা দিন।",
    key: "Key-টা ঠিক নেই। Secret key দিতে হবে, publishable বা anon key দিয়ে হবে না।",
    tables: "টেবিলগুলো পাওয়া যায়নি। আগে ওপরের SQL-টা চালান।",
    refused: "ওই অ্যাপ মেসেজটা নেয়নি। লিংকটা আবার কপি করে দিন।",
    offline: "ওখানে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।",
    secret: "Key-টা আর খোলা যাচ্ছে না। কানেকশন বাদ দিয়ে আবার কানেক্ট করুন।",
    other: "ওখান থেকে এরর এসেছে ({code})।",
    generic: "কোথাও একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
  },
};

export function problemText(problem: string): string {
  const p = connectText.problems;
  if (problem.startsWith("http_")) return p.other.replace("{code}", problem.slice(5));
  return p[problem as keyof typeof p] ?? p.generic;
}
