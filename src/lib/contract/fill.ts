import { z } from "zod";
import { formatDate, formatMoney } from "@/lib/format";
import type { Currency, Milestone } from "@/lib/types";
import { renderTemplate, type TemplateValues } from "./template";

export interface ContractInput {
  freelancerName: string;
  freelancerEmail: string;
  projectName: string;
  clientName: string;
  clientEmail: string;
  scope: string;
  deliverables: string;
  revisions: number;
  totalAmount: number;
  currency: Currency;
  milestones: Milestone[];
  deadline: string;
  paymentTerms: string;
  lateTerms: string;
}

/** The only things the LLM is allowed to write: the text blanks. */
const BlanksSchema = z.object({
  scope_of_work: z.string(),
  deliverables: z.array(z.string()),
  milestone_titles: z.array(z.string()),
  payment_terms: z.string(),
  late_payment_terms: z.string(),
});
type Blanks = z.infer<typeof BlanksSchema>;

/** Same shape as BlanksSchema, as JSON Schema for the API's structured output. */
const BLANKS_JSON_SCHEMA = {
  type: "object",
  properties: {
    scope_of_work: { type: "string" },
    deliverables: { type: "array", items: { type: "string" } },
    milestone_titles: { type: "array", items: { type: "string" } },
    payment_terms: { type: "string" },
    late_payment_terms: { type: "string" },
  },
  required: [
    "scope_of_work",
    "deliverables",
    "milestone_titles",
    "payment_terms",
    "late_payment_terms",
  ],
  additionalProperties: false,
} as const;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "anthropic/claude-opus-5.5";

const SYSTEM_PROMPT = `You fill in the blanks of a fixed English freelance contract template for freelancers in Bangladesh. You never write or change the rest of the contract.

You receive the freelancer's own answers, which may be in Bangla, English or a mix. For each blank, return clear, plain, professional English that says what the freelancer said, and nothing more:
- scope_of_work: one or two short paragraphs describing the work. Do not add tasks, promises or exclusions the freelancer did not mention.
- deliverables: one list item per deliverable, short noun phrases, in the order given.
- milestone_titles: an English title for each milestone, same count and order as the input.
- payment_terms: one or two sentences with the freelancer's payment terms.
- late_payment_terms: one or two sentences with the freelancer's late-payment terms.

Rules:
- Translate Bangla into English; keep names, platforms (e.g. Payoneer, bKash, Wise) and numbers exactly as given.
- Never invent amounts, percentages, dates, deadlines or legal obligations. If an answer is vague, keep it vague.
- Do not use markdown, headings, numbering or placeholder text. Plain sentences only.
- Do not repeat the total fee, the deadline or the parties' names; the template already contains them.

Reply with only a JSON object with exactly these keys: scope_of_work (string), deliverables (array of strings), milestone_titles (array of strings), payment_terms (string), late_payment_terms (string).`;

/** Builds the full contract: code fills facts, the LLM fills text blanks. */
export async function fillContract(
  input: ContractInput,
): Promise<{ content: string; llmFilled: boolean }> {
  let blanks: Blanks | null = null;

  if (process.env.OPENROUTER_API_KEY) {
    try {
      blanks = await askLlmForBlanks(input);
    } catch (error) {
      console.error("LLM fill failed, falling back to raw answers:", error);
    }
  }

  const llmFilled = blanks !== null;
  const b = blanks ?? rawBlanks(input);

  const values: TemplateValues = {
    AGREEMENT_DATE: formatDate(new Date().toISOString()),
    FREELANCER_NAME: input.freelancerName,
    FREELANCER_EMAIL: input.freelancerEmail,
    CLIENT_NAME: input.clientName,
    CLIENT_EMAIL: input.clientEmail,
    PROJECT_NAME: input.projectName,
    SCOPE_OF_WORK: b.scope_of_work.trim(),
    DELIVERABLES: b.deliverables.map((d) => `- ${d.trim()}`).join("\n"),
    REVISIONS:
      input.revisions === 1 ? "1 round of revisions" : `${input.revisions} rounds of revisions`,
    DEADLINE: formatDate(input.deadline),
    TOTAL_AMOUNT: formatMoney(input.totalAmount, input.currency),
    MILESTONES: input.milestones.length
      ? input.milestones
          .map((m, i) => {
            const title = b.milestone_titles[i]?.trim() || m.title;
            return `- ${title}: ${formatMoney(m.amount, input.currency)}, due ${formatDate(m.due_date)}`;
          })
          .join("\n")
      : `- Full payment: ${formatMoney(input.totalAmount, input.currency)}, due ${formatDate(input.deadline)}`,
    PAYMENT_TERMS: b.payment_terms.trim(),
    LATE_PAYMENT_TERMS: b.late_payment_terms.trim(),
  };

  return { content: renderTemplate(values), llmFilled };
}

/** Calls the model through OpenRouter (OpenAI-compatible chat API). */
async function askLlmForBlanks(input: ContractInput): Promise<Blanks | null> {
  const answers = {
    project_name: input.projectName,
    scope_of_work: input.scope,
    deliverables: input.deliverables,
    milestones: input.milestones.map((m) => m.title),
    payment_terms: input.paymentTerms,
    late_payment_terms: input.lateTerms,
  };

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      // Optional OpenRouter attribution headers.
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
      "X-Title": "Chuktipatra",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
      max_tokens: 4000,
      // Simple, well-defined task: low reasoning effort keeps it fast and cheap.
      reasoning: { effort: "low" },
      response_format: {
        type: "json_schema",
        json_schema: { name: "contract_blanks", strict: true, schema: BLANKS_JSON_SCHEMA },
      },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Freelancer's answers (JSON):\n${JSON.stringify(answers, null, 2)}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    console.warn("OpenRouter error:", res.status, (await res.text()).slice(0, 500));
    return null;
  }

  const data = (await res.json()) as {
    choices?: { finish_reason?: string; message?: { content?: string | null } }[];
  };
  const choice = data.choices?.[0];
  if (!choice?.message?.content || choice.finish_reason === "length") {
    console.warn("LLM did not finish:", choice?.finish_reason);
    return null;
  }

  const parsed = BlanksSchema.safeParse(parseJson(choice.message.content));
  if (!parsed.success) {
    console.warn("LLM returned unexpected JSON:", parsed.error.message);
    return null;
  }
  return withMilestoneTitles(parsed.data, input);
}

/** Parses JSON, tolerating a ```json fence some models add. */
function parseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function withMilestoneTitles(parsed: Blanks, input: ContractInput): Blanks {
  if (parsed.milestone_titles.length !== input.milestones.length) {
    // Keep the freelancer's own titles rather than risk misaligned rows.
    parsed.milestone_titles = input.milestones.map((m) => m.title);
  }
  return parsed;
}

/** Fallback when no API key is set or the call fails. */
function rawBlanks(input: ContractInput): Blanks {
  return {
    scope_of_work: input.scope,
    deliverables: splitLines(input.deliverables),
    milestone_titles: input.milestones.map((m) => m.title),
    payment_terms: input.paymentTerms,
    late_payment_terms: input.lateTerms,
  };
}

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean);
}
