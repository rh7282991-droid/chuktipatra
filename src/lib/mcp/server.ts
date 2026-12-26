import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getBranding } from "@/lib/branding";
import { insertDesignedContract } from "@/lib/contracts-store";
import { logActivity } from "@/lib/crm";
import { documentClient } from "@/lib/document-client";
import { buildInvoiceTemplate, INVOICE_TEMPLATES } from "@/lib/doc/invoice-templates";
import { docPlainText, type Doc, type DocKind } from "@/lib/doc/model";
import { buildProposalTemplate, PROPOSAL_TEMPLATES } from "@/lib/doc/proposal-templates";
import { validateDoc } from "@/lib/doc/schema";
import { buildTemplate, TEMPLATES } from "@/lib/doc/templates";
import { formatMoney } from "@/lib/format";
import { addDays, balance, cleanCharges, cleanItems, invoiceRef, isIsoDate, itemsTotal, todayISO } from "@/lib/invoices";
import { insertInvoice } from "@/lib/invoices-store";
import { designGuide } from "@/lib/mcp/design-guide";
import { blockInput, buildDoc, docToInput, pageInput, type BlockInput, type PageInput } from "@/lib/mcp/doc-input";
import { siteUrl } from "@/lib/signing";
import type { Contract, Invoice, Proposal } from "@/lib/types";

const INSTRUCTIONS = `Chuktipatra is a business app for Bangladeshi freelancers. These tools create and design contracts, proposals and invoices in the signed-in freelancer's account.

DESIGN FIRST: these documents go to real clients and must look premium. Before designing, call get_design_guide (once per conversation) — it explains the blocks (cover bands, edge-to-edge colour, cards, callouts, images by URL, logo), premium palettes, font pairs and a worked example.
- When the freelancer asks you to design it, make it yourself, or wants something unique: design your own blocks. Do NOT pass a template.
- Use a ready-made template only when the freelancer asks for a template or says "quick".
- After creating, give the freelancer the designer link; they can change anything there.

What is what:
- Contract: a signed agreement (one signatures block). Drafts only can be changed.
- Proposal: a priced offer the client accepts online (one items block = the price lines and total from items[]). Use {{fields}} like {{client_name}}, {{total}}, {{advance}}, {{valid_until}}. Drafts only can be changed.
- Invoice: a bill with number, dates and payment details (one items block). Use {{fields}} like {{invoice_no}}, {{due_date}}, {{payment_info}}.

Rules:
- You cannot send, sign or mark anything paid: the freelancer reviews and sends from the app.
- To change a design: get_* first, edit the blocks (keep ids; images come back as "keep"), send the full list to update_*_design.
- Do not invent facts (prices, dates, names, payment numbers) the freelancer did not give — ask, or leave a clear [placeholder]. Write in the language the freelancer asks for.`;

const KINDS = ["contract", "proposal", "invoice"] as const;
const itemInput = z.object({ description: z.string().min(1).max(500), amount: z.number().min(0).max(1e12) });
const designArgs = {
  page: pageInput,
  blocks: z.array(blockInput).min(1).max(400).optional().describe("Your own design (see get_design_guide). Leave out only when using a template."),
};

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}
function fail(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}
function links(kind: DocKind, id: string) {
  const base = `${siteUrl()}/${kind}s/${id}`;
  return { designer_url: `${base}/design`, page_url: base };
}
const dateLabel = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** A fresh MCP server whose tools act for one account (the key's or token's owner).
 *  `db` bypasses RLS: every query below filters by owner_id. */
export function createChuktipatraServer(ownerId: string, db: SupabaseClient) {
  const server = new McpServer({ name: "chuktipatra", version: "2.0.0" }, { instructions: INSTRUCTIONS });

  /** client_id, or client_name (+ email) for a new/reused client. */
  async function resolveClient(args: {
    client_id?: string;
    client_name?: string;
    client_email?: string;
  }): Promise<{ error: string } | { clientId: string | null; clientName: string; clientEmail: string }> {
    let clientId: string | null = null;
    let clientName = args.client_name?.trim() ?? "";
    let clientEmail = args.client_email?.trim() ?? "";
    if (args.client_id) {
      const { data: cl } = await db.from("clients").select("id, name, email").eq("id", args.client_id).eq("owner_id", ownerId).maybeSingle();
      if (!cl) return { error: "No client with that id in this account. Call list_clients." };
      clientId = cl.id;
      clientName ||= cl.name;
      clientEmail ||= cl.email;
    }
    if (!clientName) return { error: "Give client_id or client_name." };
    if (!clientId) {
      const found = await documentClient(db, ownerId, { name: clientName, email: clientEmail });
      if (found.error !== undefined)
        return { error: "This account's package has no room for another client. Use one from list_clients, or the freelancer can get a bigger package." };
      clientId = found.id;
    }
    return { clientId, clientName, clientEmail };
  }

  /** Builds the design from a template id or from Claude's blocks. */
  async function design(
    kind: DocKind,
    args: { template?: string; page?: PageInput; blocks?: BlockInput[] },
    templateDoc: (logo: string | null) => Doc | null,
  ): Promise<{ doc: Doc } | { error: string }> {
    if (args.template && args.blocks) return { error: "Give either template or blocks, not both." };
    if (!args.template && !args.blocks) return { error: "Give blocks (your own design — see get_design_guide) or a template id from list_templates." };
    const branding = await getBranding(db, ownerId);
    if (args.template) {
      const doc = templateDoc(branding.logo);
      return doc ? validateDoc(doc, kind) : { error: "unknown template" };
    }
    return buildDoc(kind, args.page, args.blocks!, { logo: branding.logo });
  }

  // ------------------------------------------------------------------ general

  server.registerTool(
    "get_design_guide",
    {
      title: "Design guide",
      description:
        "How to design a premium contract, proposal or invoice yourself: every block and style option (cover bands, edge-to-edge colour, " +
        "cards, callouts, images by URL, logo), premium palettes, font pairs, layout recipes, live {{fields}} and a worked example. " +
        "Read it before designing.",
      inputSchema: { kind: z.enum(KINDS).describe("What you are about to design") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ kind }) => ({ content: [{ type: "text" as const, text: designGuide(kind) }] }),
  );

  server.registerTool(
    "list_clients",
    {
      title: "List clients",
      description: "Lists the freelancer's clients (id, name, email, company, status). Use a client's id when creating documents.",
      inputSchema: { query: z.string().max(100).optional().describe("Filter by name, company or email") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query }) => {
      let q = db.from("clients").select("id, name, email, company, status").eq("owner_id", ownerId).order("name").limit(200);
      if (query) {
        const like = `%${query.replace(/[%_\\,()]/g, " ")}%`;
        q = q.or(`name.ilike.${like},company.ilike.${like},email.ilike.${like}`);
      }
      const { data, error } = await q;
      if (error) return fail(`Could not list clients: ${error.message}`);
      return json({ clients: data });
    },
  );

  server.registerTool(
    "list_templates",
    {
      title: "List ready-made templates",
      description:
        "Lists the ready-made designs for contracts, proposals or invoices. Only use one when the freelancer asks for a template or a quick " +
        "result; otherwise design your own (get_design_guide).",
      inputSchema: { kind: z.enum(KINDS).optional().describe("Default contract") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ kind }) => {
      const list = kind === "proposal" ? PROPOSAL_TEMPLATES : kind === "invoice" ? INVOICE_TEMPLATES : TEMPLATES;
      return json({ kind: kind ?? "contract", templates: list.map((m) => ({ id: m.id, name: m.name.en, name_bn: m.name.bn, best_for: m.desc.en })) });
    },
  );

  // ---------------------------------------------------------------- contracts

  server.registerTool(
    "list_contracts",
    {
      title: "List contracts",
      description: "Lists the freelancer's contracts, newest first.",
      inputSchema: {
        status: z.enum(["draft", "sent", "signed"]).optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Default 30"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ status, limit }) => {
      let q = db
        .from("contracts")
        .select("id, project_name, client_name, status, total_amount, currency, doc, created_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false })
        .limit(limit ?? 30);
      if (status) q = q.eq("status", status);
      const { data, error } = await q;
      if (error) return fail(`Could not list contracts: ${error.message}`);
      return json({
        contracts: (data ?? []).map((c) => ({
          id: c.id,
          title: c.project_name,
          client: c.client_name,
          status: c.status,
          amount: `${c.currency} ${c.total_amount}`,
          designed: Boolean(c.doc),
          created_at: c.created_at,
          ...links("contract", c.id),
        })),
      });
    },
  );

  server.registerTool(
    "get_contract",
    {
      title: "Get a contract",
      description: 'Returns one contract with its design (page + blocks, images as "keep"). Edit these blocks and pass them to update_contract_design.',
      inputSchema: { contract_id: z.string().uuid() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ contract_id }) => {
      const { data: c } = await db.from("contracts").select("*").eq("id", contract_id).eq("owner_id", ownerId).maybeSingle<Contract>();
      if (!c) return fail("No contract with that id in this account.");
      return json({
        id: c.id,
        title: c.project_name,
        client: { id: c.client_id, name: c.client_name, email: c.client_email },
        status: c.status,
        amount: c.total_amount,
        currency: c.currency,
        editable: c.status === "draft" && Boolean(c.doc),
        ...(c.doc ? { design: docToInput(c.doc) } : { note: "Made with the old template, not the designer.", text: c.content }),
        ...links("contract", c.id),
      });
    },
  );

  server.registerTool(
    "create_contract",
    {
      title: "Create a designed contract",
      description:
        "Creates a new draft contract. Give client_id (from list_clients) or client_name (a new client is created, or one with the same " +
        "email reused). Design it yourself with page + blocks (read get_design_guide first) — or, only if asked for a template, give a " +
        "template id. Returns the designer link — share it with the freelancer.",
      inputSchema: {
        title: z.string().min(1).max(200).describe('Contract name shown in the app, e.g. "Logo design agreement"'),
        client_id: z.string().uuid().optional(),
        client_name: z.string().max(200).optional(),
        client_email: z.string().email().max(320).optional(),
        amount: z.number().min(0).max(1e12).optional().describe("Total value for the dashboard (also write it in the contract)"),
        currency: z.enum(["BDT", "USD"]).optional().describe("Default BDT"),
        template: z
          .enum(TEMPLATES.map((m) => m.id) as [string, ...string[]])
          .optional()
          .describe("Only when the freelancer asks for a template"),
        ...designArgs,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      const client = await resolveClient(args);
      if ("error" in client) return fail(client.error);
      const branding = await getBranding(db, ownerId);
      const built = await design("contract", args, (logo) =>
        buildTemplate(args.template!, {
          title: args.title.trim(),
          clientName: client.clientName,
          freelancerName: branding.business_name || branding.full_name || "Freelancer",
          amount: args.amount || null,
          currency: args.currency ?? "BDT",
          date: dateLabel(),
          logo,
        }),
      );
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      const result = await insertDesignedContract(db, ownerId, {
        title: args.title.trim(),
        clientName: client.clientName,
        clientEmail: client.clientEmail,
        clientId: client.clientId,
        amount: args.amount ?? 0,
        currency: args.currency ?? "BDT",
        doc: built.doc,
      });
      if ("error" in result) return fail(`Could not save the contract: ${result.error}`);
      return json({ id: result.id, status: "draft", blocks: built.doc.blocks.length, ...links("contract", result.id) });
    },
  );

  server.registerTool(
    "update_contract_design",
    {
      title: "Change a draft contract's design",
      description:
        'Replaces the whole design of a draft contract with the blocks you send (get_contract first, keep ids and "keep" images). ' +
        "Sent or signed contracts are locked.",
      inputSchema: {
        contract_id: z.string().uuid(),
        title: z.string().min(1).max(200).optional(),
        page: pageInput,
        blocks: z.array(blockInput).min(1).max(400),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async (args) => {
      const { data: c } = await db
        .from("contracts")
        .select("id, status, doc")
        .eq("id", args.contract_id)
        .eq("owner_id", ownerId)
        .maybeSingle<Pick<Contract, "id" | "status" | "doc">>();
      if (!c) return fail("No contract with that id in this account.");
      if (c.status !== "draft") return fail(`This contract is ${c.status}; only drafts can be changed.`);
      if (!c.doc) return fail("This contract uses the old template and cannot be designed here.");

      const branding = await getBranding(db, ownerId);
      const built = await buildDoc("contract", args.page, args.blocks, { logo: branding.logo, previous: c.doc });
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      const patch: Record<string, unknown> = { doc: built.doc, content: docPlainText(built.doc) };
      if (args.title) patch.project_name = args.title.trim();
      const { data, error } = await db.from("contracts").update(patch).eq("id", c.id).eq("owner_id", ownerId).eq("status", "draft").select("id");
      if (error) return fail(`Could not save: ${error.message}`);
      if (!data?.length) return fail("The contract was sent meanwhile; it is locked now.");
      return json({ id: c.id, status: "draft", blocks: built.doc.blocks.length, ...links("contract", c.id) });
    },
  );

  // ---------------------------------------------------------------- proposals

  server.registerTool(
    "list_proposals",
    {
      title: "List proposals",
      description: "Lists the freelancer's proposals, newest first.",
      inputSchema: {
        status: z.enum(["draft", "sent", "accepted", "declined"]).optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Default 30"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ status, limit }) => {
      let q = db
        .from("proposals")
        .select("id, title, client_name, status, total, currency, valid_until, created_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false })
        .limit(limit ?? 30);
      if (status) q = q.eq("status", status);
      const { data, error } = await q;
      if (error) return fail(`Could not list proposals: ${error.message}`);
      return json({
        proposals: (data ?? []).map((p) => ({
          id: p.id,
          title: p.title,
          client: p.client_name,
          status: p.status,
          total: formatMoney(Number(p.total), p.currency),
          valid_until: p.valid_until,
          created_at: p.created_at,
          ...links("proposal", p.id),
        })),
      });
    },
  );

  server.registerTool(
    "get_proposal",
    {
      title: "Get a proposal",
      description:
        "Returns one proposal: its price lines, advance, validity and design (page + blocks). Edit the blocks and pass them to update_proposal_design.",
      inputSchema: { proposal_id: z.string().uuid() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ proposal_id }) => {
      const { data: p } = await db.from("proposals").select("*").eq("id", proposal_id).eq("owner_id", ownerId).maybeSingle<Proposal>();
      if (!p) return fail("No proposal with that id in this account.");
      return json({
        id: p.id,
        title: p.title,
        client: { id: p.client_id, name: p.client_name, email: p.client_email },
        status: p.status,
        items: p.items,
        currency: p.currency,
        total: Number(p.total),
        advance_percent: p.advance_percent,
        valid_until: p.valid_until,
        editable: p.status === "draft",
        design: docToInput(p.doc),
        ...links("proposal", p.id),
      });
    },
  );

  server.registerTool(
    "create_proposal",
    {
      title: "Create a designed proposal",
      description:
        "Creates a draft proposal (a priced offer the client accepts online). items are the price lines; the items block in the design " +
        "shows them with the total. Design it yourself with page + blocks (read get_design_guide first; use {{fields}}) — or, only if " +
        "asked for a template, give a template id. Optionally attach a contract template the client signs after accepting. " +
        "Returns the designer link.",
      inputSchema: {
        title: z.string().min(1).max(200).describe('Project name, e.g. "New website for Nova Studio"'),
        client_id: z.string().uuid().optional(),
        client_name: z.string().max(200).optional(),
        client_email: z.string().email().max(320).optional(),
        items: z.array(itemInput).min(1).max(50).describe("Price lines: what is included and its price"),
        currency: z.enum(["BDT", "USD"]).optional().describe("Default BDT"),
        advance_percent: z.number().int().min(0).max(100).optional().describe("Advance asked on acceptance, default 50"),
        valid_until: z.string().optional().describe("YYYY-MM-DD, default 14 days from today"),
        contract_template: z
          .enum(["none", ...TEMPLATES.map((m) => m.id)] as [string, ...string[]])
          .optional()
          .describe("Agreement the client signs after accepting (a contract template id), default none"),
        template: z
          .enum(PROPOSAL_TEMPLATES.map((m) => m.id) as [string, ...string[]])
          .optional()
          .describe("Only when the freelancer asks for a template"),
        ...designArgs,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      const items = cleanItems(args.items);
      if (!items.length) return fail("Give at least one price line.");
      const validUntil = args.valid_until ?? addDays(todayISO(), 14);
      if (!isIsoDate(validUntil) || validUntil < todayISO()) return fail("valid_until must be a date (YYYY-MM-DD) from today on.");
      const currency = args.currency ?? "BDT";
      const total = itemsTotal(items);

      const client = await resolveClient(args);
      if ("error" in client) return fail(client.error);
      const built = await design("proposal", args, (logo) => buildProposalTemplate(args.template!, { logo }));
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      let contractId: string | null = null;
      if (args.contract_template && args.contract_template !== "none") {
        const branding = await getBranding(db, ownerId);
        const doc = buildTemplate(args.contract_template, {
          title: args.title.trim(),
          clientName: client.clientName,
          freelancerName: branding.business_name || branding.full_name || "Freelancer",
          amount: total || null,
          currency,
          date: dateLabel(),
          logo: branding.logo,
          work: items.map((i) => i.description),
          delivery: "",
          advance: args.advance_percent ?? 50,
        });
        if (doc) {
          const made = await insertDesignedContract(db, ownerId, {
            title: args.title.trim(),
            clientName: client.clientName,
            clientEmail: client.clientEmail,
            clientId: client.clientId,
            amount: total,
            currency,
            doc,
          });
          if ("error" in made) return fail(`Could not save the agreement: ${made.error}`);
          contractId = made.id;
        }
      }

      const { data, error } = await db
        .from("proposals")
        .insert({
          owner_id: ownerId,
          client_id: client.clientId,
          contract_id: contractId,
          title: args.title.trim(),
          client_name: client.clientName,
          client_email: client.clientEmail,
          items,
          currency,
          total,
          advance_percent: args.advance_percent ?? 50,
          valid_until: validUntil,
          doc: built.doc,
        })
        .select("id")
        .single();
      if (error || !data) {
        if (contractId) await db.from("contracts").delete().eq("id", contractId).eq("owner_id", ownerId).eq("status", "draft");
        return fail(`Could not save the proposal: ${error?.message ?? "unknown error"}`);
      }
      await logActivity(db, ownerId, client.clientId, "note", `Proposal drafted with Claude: ${args.title.trim()} · ${formatMoney(total, currency)}`);
      return json({
        id: data.id,
        status: "draft",
        total: formatMoney(total, currency),
        agreement_contract_id: contractId,
        ...links("proposal", data.id),
      });
    },
  );

  server.registerTool(
    "update_proposal_design",
    {
      title: "Change a draft proposal's design",
      description: 'Replaces the whole design of a draft proposal (get_proposal first, keep ids and "keep" images). Sent proposals are locked.',
      inputSchema: { proposal_id: z.string().uuid(), page: pageInput, blocks: z.array(blockInput).min(1).max(400) },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async (args) => {
      const { data: p } = await db.from("proposals").select("id, status, doc").eq("id", args.proposal_id).eq("owner_id", ownerId).maybeSingle();
      if (!p) return fail("No proposal with that id in this account.");
      if (p.status !== "draft") return fail(`This proposal is ${p.status}; only drafts can be changed.`);
      const branding = await getBranding(db, ownerId);
      const built = await buildDoc("proposal", args.page, args.blocks, { logo: branding.logo, previous: p.doc as Doc });
      if ("error" in built) return fail(`Design not valid — ${built.error}`);
      const { data, error } = await db.from("proposals").update({ doc: built.doc }).eq("id", p.id).eq("owner_id", ownerId).eq("status", "draft").select("id");
      if (error) return fail(`Could not save: ${error.message}`);
      if (!data?.length) return fail("The proposal was sent meanwhile; it is locked now.");
      return json({ id: p.id, status: "draft", blocks: built.doc.blocks.length, ...links("proposal", p.id) });
    },
  );

  // ----------------------------------------------------------------- invoices

  server.registerTool(
    "list_invoices",
    {
      title: "List invoices",
      description: "Lists the freelancer's invoices, newest first.",
      inputSchema: {
        status: z.enum(["unpaid", "paid"]).optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Default 30"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ status, limit }) => {
      let q = db
        .from("invoices")
        .select("id, number, title, client_name, status, total, paid_amount, currency, due_date, created_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false })
        .limit(limit ?? 30);
      if (status) q = q.eq("status", status);
      const { data, error } = await q;
      if (error) return fail(`Could not list invoices: ${error.message}`);
      return json({
        invoices: (data ?? []).map((i) => ({
          id: i.id,
          number: invoiceRef(i.number),
          title: i.title,
          client: i.client_name,
          status: i.status,
          total: formatMoney(Number(i.total), i.currency),
          still_due: formatMoney(balance(i), i.currency),
          due_date: i.due_date,
          ...links("invoice", i.id),
        })),
      });
    },
  );

  server.registerTool(
    "get_invoice",
    {
      title: "Get an invoice",
      description: "Returns one invoice: lines, dates, payment details and design (page + blocks). Edit the blocks and pass them to update_invoice_design.",
      inputSchema: { invoice_id: z.string().uuid() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ invoice_id }) => {
      const { data: i } = await db.from("invoices").select("*").eq("id", invoice_id).eq("owner_id", ownerId).maybeSingle<Invoice>();
      if (!i) return fail("No invoice with that id in this account.");
      return json({
        id: i.id,
        number: invoiceRef(i.number),
        title: i.title,
        client: { id: i.client_id, name: i.client_name, email: i.client_email },
        status: i.status,
        items: i.items,
        currency: i.currency,
        discount: Number(i.discount),
        vat_percent: Number(i.vat_percent),
        total: Number(i.total),
        still_due: balance(i),
        issue_date: i.issue_date,
        due_date: i.due_date,
        payment_info: i.payment_info,
        notes: i.notes,
        design: i.doc ? docToInput(i.doc) : null,
        ...links("invoice", i.id),
      });
    },
  );

  server.registerTool(
    "create_invoice",
    {
      title: "Create a designed invoice",
      description:
        "Creates an unpaid invoice with the next number. items are the lines; the items block in the design shows them with the total. " +
        "Design it yourself with page + blocks (read get_design_guide first; use {{fields}}) — or, only if asked for a template, give a " +
        "template id. Returns the designer link. The freelancer sends it from the app.",
      inputSchema: {
        title: z.string().min(1).max(200).describe('What the invoice is for, e.g. "Website — advance"'),
        client_id: z.string().uuid().optional(),
        client_name: z.string().max(200).optional(),
        client_email: z.string().email().max(320).optional(),
        contract_id: z.string().uuid().optional().describe("Link to a contract of this account (optional)"),
        items: z.array(itemInput).min(1).max(50),
        currency: z.enum(["BDT", "USD"]).optional().describe("Default BDT"),
        discount: z.number().min(0).optional().describe("Amount taken off the lines' sum, before VAT. Default 0"),
        vat_percent: z.number().min(0).max(100).optional().describe("VAT %, on the sum after the discount. Default 0"),
        issue_date: z.string().optional().describe("YYYY-MM-DD, default today"),
        due_date: z.string().optional().describe("YYYY-MM-DD, default 15 days after issue_date"),
        payment_info: z.string().max(2000).optional().describe("How to pay (bank, bKash, Payoneer…), only what the freelancer gave you"),
        notes: z.string().max(2000).optional(),
        template: z
          .enum(INVOICE_TEMPLATES.map((m) => m.id) as [string, ...string[]])
          .optional()
          .describe("Only when the freelancer asks for a template"),
        ...designArgs,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      const items = cleanItems(args.items);
      if (!items.length) return fail("Give at least one line.");
      const charges = cleanCharges(items, args.discount, args.vat_percent);
      if (!charges) return fail("The discount must be less than the lines' sum, and VAT between 0 and 100.");
      const issueDate = args.issue_date ?? todayISO();
      const dueDate = args.due_date ?? addDays(issueDate, 15);
      if (!isIsoDate(issueDate) || !isIsoDate(dueDate) || dueDate < issueDate) return fail("Dates must be YYYY-MM-DD and due_date on/after issue_date.");

      let contractId: string | null = null;
      let fromContract: { client_id: string | null; client_name: string; client_email: string } | null = null;
      if (args.contract_id) {
        const { data: c } = await db
          .from("contracts")
          .select("id, client_id, client_name, client_email")
          .eq("id", args.contract_id)
          .eq("owner_id", ownerId)
          .maybeSingle();
        if (!c) return fail("No contract with that id in this account.");
        contractId = c.id;
        fromContract = c;
      }
      const client = await resolveClient({
        client_id: args.client_id ?? fromContract?.client_id ?? undefined,
        client_name: args.client_name ?? fromContract?.client_name,
        client_email: args.client_email ?? fromContract?.client_email,
      });
      if ("error" in client) return fail(client.error);

      const built = await design("invoice", args, (logo) => buildInvoiceTemplate(args.template!, { logo }));
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      const currency = args.currency ?? "BDT";
      const { total } = charges;
      const created = await insertInvoice(db, {
        doc: built.doc,
        owner_id: ownerId,
        client_id: client.clientId,
        contract_id: contractId,
        title: args.title.trim(),
        client_name: client.clientName,
        client_email: client.clientEmail,
        items,
        currency,
        ...charges,
        issue_date: issueDate,
        due_date: dueDate,
        payment_info: args.payment_info?.trim() ?? "",
        notes: args.notes?.trim() ?? "",
      });
      if (!created) return fail("Could not save the invoice.");
      await logActivity(
        db,
        ownerId,
        client.clientId,
        "payment",
        `Invoice created with Claude: ${invoiceRef(created.number)} · ${args.title.trim()} · ${formatMoney(total, currency)}`,
      );
      return json({
        id: created.id,
        number: invoiceRef(created.number),
        total: formatMoney(total, currency),
        due_date: dueDate,
        ...links("invoice", created.id),
      });
    },
  );

  server.registerTool(
    "update_invoice_design",
    {
      title: "Change an invoice's design",
      description: 'Replaces the whole design of an invoice (get_invoice first, keep ids and "keep" images). Paid invoices are locked.',
      inputSchema: { invoice_id: z.string().uuid(), page: pageInput, blocks: z.array(blockInput).min(1).max(400) },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async (args) => {
      const { data: i } = await db.from("invoices").select("id, status, doc").eq("id", args.invoice_id).eq("owner_id", ownerId).maybeSingle();
      if (!i) return fail("No invoice with that id in this account.");
      if (i.status === "paid") return fail("This invoice is paid; its design is locked.");
      const branding = await getBranding(db, ownerId);
      const built = await buildDoc("invoice", args.page, args.blocks, { logo: branding.logo, previous: (i.doc as Doc | null) ?? null });
      if ("error" in built) return fail(`Design not valid — ${built.error}`);
      const { error } = await db.from("invoices").update({ doc: built.doc }).eq("id", i.id).eq("owner_id", ownerId);
      if (error) return fail(`Could not save: ${error.message}`);
      return json({ id: i.id, blocks: built.doc.blocks.length, ...links("invoice", i.id) });
    },
  );

  return server;
}
