/**
 * Sends email through Resend (https://resend.com) with its HTTP API.
 * Needs RESEND_API_KEY and EMAIL_FROM, e.g.
 *   EMAIL_FROM="Chuktipatra <billing@yourdomain.com>"
 * Without them the app runs in test mode: nothing is sent.
 */

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export type SendResult = { status: "sent"; id: string } | { status: "failed"; error: string } | { status: "test" };

export async function sendEmail(msg: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  fromName?: string;
}): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { status: "test" };

  // Show the freelancer's name, keep the verified address: "Rahim via Chuktipatra <billing@…>"
  const address = /<([^>]+)>/.exec(from)?.[1] ?? from;
  const sender = msg.fromName ? `${msg.fromName.replace(/["<>\r\n]/g, "").slice(0, 60)} via Chuktipatra <${address}>` : from;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: sender,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !body.id) return { status: "failed", error: (body.message ?? `HTTP ${res.status}`).slice(0, 500) };
    return { status: "sent", id: body.id };
  } catch (e) {
    return { status: "failed", error: String(e instanceof Error ? e.message : e).slice(0, 500) };
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
