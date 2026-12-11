import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getBranding } from "@/lib/branding";
import { insertDesignedContract } from "@/lib/contracts-store";
import { DOC_FONTS, docPlainText, SWATCHES, type Doc } from "@/lib/doc/model";
import { validateDoc } from "@/lib/doc/schema";
import { buildTemplate, TEMPLATES } from "@/lib/doc/templates";
import { blockInput, buildDoc, docToInput, pageInput } from "@/lib/mcp/doc-input";
import { siteUrl } from "@/lib/signing";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Contract } from "@/lib/types";

const FONT_LIST = DOC_FONTS.map((f) => `${f.id} (${f.script})`).join(", ");

const INSTRUCTIONS = `Chuktipatra is a contract app for Bangladeshi freelancers. These tools create and design contracts in the signed-in freelancer's account.

How a contract is built: a list of blocks on an A4 page (794 px wide), top to bottom — heading, text, list, table, image, logo, divider, spacer, and one signatures block where both parties sign (added at the end if you leave it out).

Premium templates: list_templates shows ready-made designs (general freelance, web/software with milestones, retainer, events/photography, full Bangla, design/branding). When the freelancer wants a quick, polished contract, suggest one and create it with template; then tailor it with get_contract + update_contract_design (fill the [bracketed] parts with facts they gave you).

Design tips:
- Fonts: ${FONT_LIST}. For Bangla text use a bengali font (hind-siliguri is the default for Bangla letters). Latin fonts fall back to Hind Siliguri for Bangla letters automatically.
- Colours are #rrggbb. Suggested palette: ${SWATCHES.join(", ")}.
- A strong look: a heading with a dark bg, white text, padding 20–28 and radius 10–14; tables for fees, milestones and dates; dividers between sections.
- Write the contract in the language the freelancer asks for; English is usual for clients abroad.

Rules:
- New contracts are drafts. You cannot send or sign them: the freelancer reviews the design, signs and sends the client link in the app. Always give the freelancer the designer link from the result.
- Only drafts can be changed. To change a design, call get_contract, edit the blocks (keep ids; images come back as "keep"), and send the full list to update_contract_design.
- The contract text is the freelancer's legal agreement: write clear, fair terms and do not invent facts (prices, dates, names) the freelancer did not give — ask, or leave a clear placeholder like [date].`;

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}
function fail(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}
function links(id: string) {
  return { designer_url: `${siteUrl()}/contracts/${id}/design`, contract_url: `${siteUrl()}/contracts/${id}` };
}

/** A fresh MCP server whose tools act for one account (the API key's owner). */
export function createChuktipatraServer(ownerId: string) {
  const server = new McpServer({ name: "chuktipatra", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  const db = createAdminClient(); // bypasses RLS: every query below filters by owner_id

  server.registerTool(
    "list_clients",
    {
      title: "List clients",
      description: "Lists the freelancer's clients (id, name, email, company, status). Use a client's id in create_contract.",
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
          ...links(c.id),
        })),
      });
    },
  );

  server.registerTool(
    "get_contract",
    {
      title: "Get a contract",
      description:
        "Returns one contract with its design (page + blocks, images as \"keep\"). Edit these blocks and pass them to update_contract_design.",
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
        ...links(c.id),
      });
    },
  );

  server.registerTool(
    "list_templates",
    {
      title: "List premium templates",
      description:
        "Lists the ready-made designed contract templates. Pass a template id to create_contract to start from it; " +
        "the freelancer's name, client, title, fee and logo are filled in, and [bracketed] parts are left to fill.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () =>
      json({
        templates: TEMPLATES.map((m) => ({ id: m.id, name: m.name.en, name_bn: m.name.bn, best_for: m.desc.en })),
      }),
  );

  server.registerTool(
    "create_contract",
    {
      title: "Create a designed contract",
      description:
        "Creates a new draft contract with your design. Give either client_id (from list_clients) or client_name (a new client is " +
        "created, or an existing one with the same email is reused). Either design it yourself with blocks, or give a template id " +
        "(from list_templates) and no blocks; to tailor a template, create it, then get_contract and update_contract_design. " +
        "Returns the designer link — share it with the freelancer.",
      inputSchema: {
        title: z.string().min(1).max(200).describe("Contract name shown in the app, e.g. \"Logo design agreement\""),
        client_id: z.string().uuid().optional(),
        client_name: z.string().max(200).optional(),
        client_email: z.string().email().max(320).optional(),
        amount: z.number().min(0).max(1e12).optional().describe("Total value for the dashboard (also write it in the contract)"),
        currency: z.enum(["BDT", "USD"]).optional().describe("Default BDT"),
        template: z.enum(TEMPLATES.map((m) => m.id) as [string, ...string[]]).optional().describe("Start from a premium template"),
        page: pageInput,
        blocks: z.array(blockInput).min(1).max(400).optional().describe("Your own design (leave out when using a template)"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (args) => {
      let clientId: string | null = null;
      let clientName = args.client_name?.trim() ?? "";
      let clientEmail = args.client_email?.trim() ?? "";
      if (args.client_id) {
        const { data: cl } = await db
          .from("clients")
          .select("id, name, email")
          .eq("id", args.client_id)
          .eq("owner_id", ownerId)
          .maybeSingle();
        if (!cl) return fail("No client with that id in this account. Call list_clients.");
        clientId = cl.id;
        clientName ||= cl.name;
        clientEmail ||= cl.email;
      }
      if (!clientName) return fail("Give client_id or client_name.");

      if (args.template && args.blocks) return fail("Give either template or blocks, not both.");
      if (!args.template && !args.blocks) return fail("Give blocks (your own design) or a template id from list_templates.");

      const branding = await getBranding(db, ownerId);
      let built: { doc: Doc } | { error: string };
      if (args.template) {
        const doc = buildTemplate(args.template, {
          title: args.title.trim(),
          clientName,
          freelancerName: branding.business_name || branding.full_name || "Freelancer",
          amount: args.amount || null,
          currency: args.currency ?? "BDT",
          date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
          logo: branding.logo,
        });
        built = doc ? validateDoc(doc) : { error: "unknown template" };
      } else {
        built = buildDoc(args.page, args.blocks!, { logo: branding.logo });
      }
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      const result = await insertDesignedContract(db, ownerId, {
        title: args.title.trim(),
        clientName,
        clientEmail,
        clientId,
        amount: args.amount ?? 0,
        currency: args.currency ?? "BDT",
        doc: built.doc,
      });
      if ("error" in result) return fail(`Could not save the contract: ${result.error}`);
      return json({ id: result.id, status: "draft", blocks: built.doc.blocks.length, ...links(result.id) });
    },
  );

  server.registerTool(
    "update_contract_design",
    {
      title: "Change a draft contract's design",
      description:
        "Replaces the whole design of a draft contract with the blocks you send (get_contract first, keep ids and \"keep\" images). " +
        "Sent or signed contracts are locked.",
      inputSchema: {
        contract_id: z.string().uuid(),
        title: z.string().min(1).max(200).optional(),
        page: pageInput,
        blocks: z.array(blockInput).min(1).max(400),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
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
      const built = buildDoc(args.page, args.blocks, { logo: branding.logo, previous: c.doc });
      if ("error" in built) return fail(`Design not valid — ${built.error}`);

      const patch: Record<string, unknown> = { doc: built.doc, content: docPlainText(built.doc) };
      if (args.title) patch.project_name = args.title.trim();
      const { data, error } = await db
        .from("contracts")
        .update(patch)
        .eq("id", c.id)
        .eq("owner_id", ownerId)
        .eq("status", "draft")
        .select("id");
      if (error) return fail(`Could not save: ${error.message}`);
      if (!data?.length) return fail("The contract was sent meanwhile; it is locked now.");
      return json({ id: c.id, status: "draft", blocks: built.doc.blocks.length, ...links(c.id) });
    },
  );

  return server;
}
