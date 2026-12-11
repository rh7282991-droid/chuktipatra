/**
 * The fixed English contract template (v1).
 *
 * Only the {{PLACEHOLDERS}} change between contracts. Some are filled by code
 * straight from the form (names, emails, amounts, dates — so numbers can never
 * be altered by the model); the rest (marked LLM) are short pieces of text the
 * LLM writes from the freelancer's answers. The LLM never sees or rewrites the
 * surrounding clauses.
 *
 * Format: "# " title, "## " section heading, "- " list item, blank line = gap.
 */
export const TEMPLATE_VERSION = "v1";

export const CONTRACT_TEMPLATE = `# FREELANCE SERVICE AGREEMENT

This Freelance Service Agreement (the "Agreement") is made on {{AGREEMENT_DATE}} between:

- Freelancer: {{FREELANCER_NAME}} ({{FREELANCER_EMAIL}}) (the "Freelancer")
- Client: {{CLIENT_NAME}} ({{CLIENT_EMAIL}}) (the "Client")

for the project "{{PROJECT_NAME}}" (the "Project").

## 1. Scope of Work

{{SCOPE_OF_WORK}}

Any work not described above is outside the scope of this Agreement.

## 2. Deliverables

The Freelancer will deliver the following:

{{DELIVERABLES}}

## 3. Revisions

The fee includes {{REVISIONS}}. Further revisions, or changes outside the Scope of Work, will be quoted separately and need the Client's written approval before work starts.

## 4. Timeline

The Freelancer will complete the Project by {{DEADLINE}}. If the Client is late with feedback, materials or approvals, the deadline moves by the same amount of time.

## 5. Fees and Milestones

The total fee for the Project is {{TOTAL_AMOUNT}}. It is payable in the following milestones:

{{MILESTONES}}

## 6. Payment Terms

{{PAYMENT_TERMS}}

## 7. Late Payment

{{LATE_PAYMENT_TERMS}}

## 8. Intellectual Property

When the Freelancer has received full payment, all rights in the final deliverables pass to the Client. The Freelancer keeps the rights in their pre-existing materials, tools and know-how, and may show the work in a portfolio unless the Client objects in writing.

## 9. Confidentiality

Each party will keep the other party's non-public information confidential and use it only for the Project.

## 10. Independent Contractor

The Freelancer works as an independent contractor, not as an employee of the Client, and is responsible for their own taxes.

## 11. Termination

Either party may end this Agreement by written notice if the other party seriously breaches it and does not fix the breach within 7 days. On termination, the Client will pay for all work completed up to the termination date.

## 12. Limitation of Liability

Neither party is liable for indirect or consequential losses. The Freelancer's total liability under this Agreement will not exceed the fees actually paid to the Freelancer.

## 13. Entire Agreement and Changes

This Agreement is the entire agreement between the parties about the Project. Any change must be agreed in writing; email is enough.

## 14. Governing Law

This Agreement is governed by the laws of Bangladesh.

## 15. Electronic Signatures

The parties agree to sign this Agreement electronically. Typing a full name, adding a photo of a handwritten signature and clicking "Sign" is each party's signature on this Agreement. The signature image is placed on this Agreement.
`;

export type TemplateValues = Record<
  | "AGREEMENT_DATE"
  | "FREELANCER_NAME"
  | "FREELANCER_EMAIL"
  | "CLIENT_NAME"
  | "CLIENT_EMAIL"
  | "PROJECT_NAME"
  | "SCOPE_OF_WORK" // LLM
  | "DELIVERABLES" // LLM (list)
  | "REVISIONS"
  | "DEADLINE"
  | "TOTAL_AMOUNT"
  | "MILESTONES" // titles by LLM, amounts/dates by code
  | "PAYMENT_TERMS" // LLM
  | "LATE_PAYMENT_TERMS", // LLM
  string
>;

export function renderTemplate(values: TemplateValues): string {
  return CONTRACT_TEMPLATE.replace(/\{\{([A-Z_]+)\}\}/g, (match, key: string) =>
    key in values ? values[key as keyof TemplateValues] : match,
  );
}
