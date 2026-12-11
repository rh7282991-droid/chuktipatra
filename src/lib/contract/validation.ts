import { z } from "zod";

const text = (max = 5000) => z.string().trim().min(1).max(max);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const MilestoneSchema = z.object({
  title: text(200),
  amount: z.coerce.number().nonnegative(),
  due_date: isoDate,
});

export const ContractFormSchema = z.object({
  project_name: text(200),
  client_name: text(200),
  client_email: z.string().trim().email(),
  scope: text(),
  deliverables: text(),
  revisions: z.coerce.number().int().min(0).max(100),
  total_amount: z.coerce.number().positive(),
  currency: z.enum(["USD", "BDT"]),
  milestones: z.array(MilestoneSchema).max(20),
  deadline: isoDate,
  payment_terms: text(2000),
  late_payment_terms: text(2000),
});

export type ContractForm = z.infer<typeof ContractFormSchema>;

/** Reads the contract form out of FormData (milestones come as JSON). */
export function parseContractForm(formData: FormData) {
  let milestones: unknown = [];
  try {
    milestones = JSON.parse(String(formData.get("milestones") ?? "[]"));
  } catch {
    milestones = null;
  }
  const raw = {
    project_name: formData.get("project_name"),
    client_name: formData.get("client_name"),
    client_email: formData.get("client_email"),
    scope: formData.get("scope"),
    deliverables: formData.get("deliverables"),
    revisions: formData.get("revisions"),
    total_amount: formData.get("total_amount"),
    currency: formData.get("currency"),
    milestones,
    deadline: formData.get("deadline"),
    payment_terms: formData.get("payment_terms"),
    late_payment_terms: formData.get("late_payment_terms"),
  };
  return ContractFormSchema.safeParse(raw);
}
