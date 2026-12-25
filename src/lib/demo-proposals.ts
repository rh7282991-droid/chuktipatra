import { addDays, todayISO } from "@/lib/invoices";
import type { Proposal } from "@/lib/types";

export type ProposalRow = Pick<
  Proposal,
  "id" | "title" | "client_name" | "client_id" | "total" | "currency" | "status" | "valid_until" | "created_at" | "viewed_at" | "responded_at"
>;

/**
 * Sample proposals, one for each way a proposal can go. They are only shown
 * while the freelancer has none of their own, and are never saved.
 */
export function demoProposals(today = todayISO()): ProposalRow[] {
  const at = (daysAgo: number) => `${addDays(today, -daysAgo)}T06:00:00Z`;
  const row = (
    n: number,
    title: string,
    client_name: string,
    total: number,
    status: Proposal["status"],
    made: number,
    validFor: number,
    more: Partial<ProposalRow> = {},
  ): ProposalRow => ({
    id: `demo-${n}`,
    title,
    client_name,
    client_id: null,
    total,
    currency: "BDT",
    status,
    created_at: at(made),
    valid_until: addDays(today, validFor),
    viewed_at: null,
    responded_at: null,
    ...more,
  });

  return [
    row(1, "রেস্টুরেন্টের ওয়েবসাইট ও অনলাইন অর্ডার", "স্বাদ কিচেন", 45000, "draft", 0, 14),
    row(2, "লোগো ও ব্র্যান্ড গাইড", "নকশি ক্রাফটস", 18000, "sent", 1, 13),
    row(3, "অনলাইন শপ, বিকাশ পেমেন্ট সহ", "সবুজ বাজার", 85000, "sent", 4, 10, { viewed_at: at(3) }),
    row(4, "Mobile app UI design", "Brightline Studio", 650, "accepted", 9, 5, { currency: "USD", viewed_at: at(8), responded_at: at(7) }),
    row(5, "ফেসবুক পেজ ম্যানেজমেন্ট, ৩ মাস", "আলো ফ্যাশন", 30000, "accepted", 16, -2, { viewed_at: at(15), responded_at: at(14) }),
    row(6, "প্রোডাক্ট ভিডিও, ৫টি", "মাটির ঘর", 25000, "sent", 24, -10, { viewed_at: at(22) }),
    row(7, "কোচিং সেন্টারের ওয়েবসাইট", "দিশারী একাডেমি", 35000, "declined", 30, -16, { viewed_at: at(29), responded_at: at(27) }),
  ];
}
