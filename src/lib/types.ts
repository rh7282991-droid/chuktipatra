import type { Doc } from "@/lib/doc/model";

export type ContractStatus = "draft" | "sent" | "signed";
export type Currency = "USD" | "BDT";
export type SignerParty = "freelancer" | "client";

export interface Milestone {
  title: string;
  amount: number;
  due_date: string; // YYYY-MM-DD
}

export interface Contract {
  id: string;
  owner_id: string;
  status: ContractStatus;
  project_name: string;
  client_name: string;
  client_email: string;
  scope: string;
  deliverables: string;
  revisions: number;
  total_amount: number;
  currency: Currency;
  milestones: Milestone[];
  deadline: string;
  payment_terms: string;
  late_payment_terms: string;
  content: string;
  template_version: string;
  llm_filled: boolean;
  client_id: string | null;
  /** Free-form designed document (null on template contracts). */
  doc: Doc | null;
  share_token: string | null;
  sent_at: string | null;
  signed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Signature {
  id: string;
  contract_id: string;
  party: SignerParty;
  signer_name: string;
  signer_email: string | null;
  ip_address: string | null;
  user_agent: string | null;
  content_hash: string;
  signed_at: string;
  /** Cleaned-up handwritten signature as a PNG data URL (null on old rows). */
  signature_image: string | null;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  business_name: string;
  phone: string;
  address: string;
  website: string;
  /** PNG/JPEG data URL, or null. */
  logo: string | null;
}

/** What the agreement letterhead needs about the freelancer. */
export type Branding = Pick<
  Profile,
  "full_name" | "email" | "business_name" | "phone" | "address" | "website" | "logo"
>;

export type ClientStatus = "lead" | "active" | "past";
export type DealStage = "lead" | "proposal" | "negotiation" | "won" | "lost";
export type ActivityKind = "note" | "call" | "email" | "meeting" | "contract" | "payment";

export interface InvoiceItem {
  description: string;
  amount: number;
}

/** Stored status; "overdue" is derived (unpaid and past due). */
export type InvoiceStatus = "unpaid" | "paid";
export type InvoiceState = "unpaid" | "overdue" | "paid";

export interface Invoice {
  id: string;
  owner_id: string;
  client_id: string | null;
  contract_id: string | null;
  number: number;
  title: string;
  client_name: string;
  client_email: string;
  items: InvoiceItem[];
  currency: Currency;
  /** Taken off the lines' sum, before VAT. */
  discount: number;
  vat_percent: number;
  total: number;
  /** Sum of its payments, kept by the database. */
  paid_amount: number;
  issue_date: string; // YYYY-MM-DD
  due_date: string; // YYYY-MM-DD
  status: InvoiceStatus;
  paid_at: string | null; // YYYY-MM-DD
  paid_method: string;
  payment_info: string;
  notes: string;
  share_token: string;
  /** First open by the client. */
  viewed_at: string | null;
  view_count?: number;
  last_viewed_at?: string | null;
  /** Send the client automatic email reminders while unpaid. */
  auto_remind: boolean;
  /** Free-form design (null: the built-in simple layout). */
  doc?: Doc | null;
  created_at: string;
  updated_at: string;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  paid_on: string; // YYYY-MM-DD
  method: string;
}

export type ProposalStatus = "draft" | "sent" | "accepted" | "declined";
/** Stored status, plus "expired": sent and past valid_until. */
export type ProposalState = ProposalStatus | "expired";

export interface Proposal {
  id: string;
  owner_id: string;
  client_id: string | null;
  /** The agreement the client signs after accepting (null: no contract). */
  contract_id: string | null;
  /** The advance invoice, created once the client has signed. */
  invoice_id: string | null;
  title: string;
  client_name: string;
  client_email: string;
  items: InvoiceItem[];
  currency: Currency;
  total: number;
  advance_percent: number;
  valid_until: string | null; // YYYY-MM-DD
  doc: Doc;
  status: ProposalStatus;
  share_token: string | null;
  sent_at: string | null;
  /** First open by the client. */
  viewed_at: string | null;
  view_count?: number;
  last_viewed_at?: string | null;
  responded_at: string | null;
  responder_name: string;
  decline_reason: string;
  created_at: string;
  updated_at: string;
}

export type ReminderKind = "before_due" | "overdue_1" | "overdue_7" | "overdue_14" | "manual";

export interface InvoiceReminder {
  id: string;
  invoice_id: string;
  owner_id: string;
  kind: ReminderKind;
  sent_to: string;
  status: "sent" | "failed" | "test";
  error: string;
  created_at: string;
}

export interface Client {
  id: string;
  owner_id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  website: string;
  notes: string;
  status: ClientStatus;
  created_at: string;
  updated_at: string;
}

export interface Deal {
  id: string;
  owner_id: string;
  client_id: string;
  title: string;
  value: number;
  currency: Currency;
  stage: DealStage;
  expected_close: string | null;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  owner_id: string;
  client_id: string;
  kind: ActivityKind;
  body: string;
  created_at: string;
}

export interface Task {
  id: string;
  owner_id: string;
  client_id: string | null;
  title: string;
  due_date: string | null;
  done: boolean;
  created_at: string;
}
