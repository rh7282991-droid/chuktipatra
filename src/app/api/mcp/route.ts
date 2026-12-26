import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ownerFromAuthHeader } from "@/lib/api-keys";
import { originOf, resourceMetadataUrl, SCOPE } from "@/lib/oauth";
import { createChuktipatraServer } from "@/lib/mcp/server";
import { getAccess, type Access } from "@/lib/plan";
import { siteUrl } from "@/lib/signing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Call {
  id?: string | number;
  method?: string;
  params?: { name?: string; arguments?: { contract_id?: unknown } };
}

/** Why the package doesn't allow these tool calls, in words the AI can pass on; null when it does. */
function refusal(a: Access, calls: Call[]): string | null {
  const tools = calls.filter((c) => c?.method === "tools/call");
  if (!tools.length) return null;
  const more = `The freelancer can get or renew a package at ${siteUrl()}/plan.`;
  if (a.state !== "active") return `This Chuktipatra account has no running package. ${more}`;
  if (!a.features.includes("claude")) return `Using Chuktipatra from an AI app (Claude, ChatGPT) is not part of this account's package. ${more}`;
  // An invoice for a contract belongs to a job that is already counted.
  const made = tools.filter(
    (c) => /^create_(contract|proposal|invoice)$/.test(c.params?.name ?? "") && !(c.params?.name === "create_invoice" && c.params.arguments?.contract_id),
  );
  if (a.limit !== null && made.length > 0 && a.used + made.length > a.limit) return `This account has used up its ${a.limit} jobs for this month. ${more}`;
  return null;
}

/**
 * MCP endpoint (Streamable HTTP, stateless): Claude and ChatGPT connect here with an
 * OAuth token, or with
 * `Authorization: Bearer <api key>` made in Settings. Each request gets its
 * own server bound to the key's owner.
 */
async function handle(req: Request): Promise<Response> {
  const owner = await ownerFromAuthHeader(req.headers.get("authorization"));
  if (!owner) {
    // Tells the app where to start the OAuth "Connect" flow (MCP auth spec).
    const challenge = `Bearer realm="chuktipatra", resource_metadata="${resourceMetadataUrl(originOf(req))}", scope="${SCOPE}"`;
    return Response.json(
      {
        jsonrpc: "2.0",
        error: { code: -32001, message: "Not connected. Connect Chuktipatra in Claude or ChatGPT, or use an API key from Settings." },
        id: null,
      },
      {
        status: 401,
        headers: { "WWW-Authenticate": challenge, "Access-Control-Expose-Headers": "WWW-Authenticate", "Access-Control-Allow-Origin": "*" },
      },
    );
  }

  const { db, ownerId } = owner;

  if (req.method === "POST") {
    const body: unknown = await req
      .clone()
      .json()
      .catch(() => null);
    const calls = [body].flat() as Call[];
    const why = calls.some((c) => c?.method === "tools/call") ? refusal(await getAccess(db, ownerId), calls) : null;
    if (why) {
      const answers = calls
        .filter((c) => c?.id !== undefined)
        .map((c) => ({ jsonrpc: "2.0", id: c.id, result: { content: [{ type: "text", text: why }], isError: true } }));
      return Response.json(Array.isArray(body) ? answers : answers[0]);
    }
  }

  const server = createChuktipatraServer(ownerId, db);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Stateless: nothing to keep once the response is built.
    void transport.close();
    void server.close();
  }
}

export { handle as GET, handle as POST, handle as DELETE };
