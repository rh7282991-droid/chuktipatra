import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ownerFromAuthHeader } from "@/lib/api-keys";
import { originOf, resourceMetadataUrl, SCOPE } from "@/lib/oauth";
import { createChuktipatraServer } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * MCP endpoint (Streamable HTTP, stateless): Claude connects here with
 * `Authorization: Bearer <api key>` made in Settings. Each request gets its
 * own server bound to the key's owner.
 */
async function handle(req: Request): Promise<Response> {
  const ownerId = await ownerFromAuthHeader(req.headers.get("authorization"));
  if (!ownerId) {
    // Tells Claude where to start the OAuth "Connect" flow (MCP auth spec).
    const challenge = `Bearer realm="chuktipatra", resource_metadata="${resourceMetadataUrl(originOf(req))}", scope="${SCOPE}"`;
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Not connected. Connect Chuktipatra in Claude, or use an API key from Settings." }, id: null },
      {
        status: 401,
        headers: { "WWW-Authenticate": challenge, "Access-Control-Expose-Headers": "WWW-Authenticate", "Access-Control-Allow-Origin": "*" },
      },
    );
  }

  const server = createChuktipatraServer(ownerId);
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
