import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_FLOW_COOKIE, GOOGLE_LINKING } from "@/lib/google";
import { publicOrigin } from "@/lib/platform";
import { createClient } from "@/lib/supabase/server";

/** Target of the sign-up confirmation and password reset emails, and of "Sign in with Google". Handles both the
 *  token_hash template (recommended) and the default PKCE ?code= link. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = publicOrigin(request.headers);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const supabase = await createClient();
  let ok = false;
  let recovery = type === "recovery";

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    // Set by resetPasswordForEmail; the library returns it but leaves it out of its types.
    recovery = (data as { redirectType?: string | null }).redirectType === "recovery";
  }

  // Coming back from Google: continue where they started. Set by our own server action.
  const store = await cookies();
  const next = store.get(GOOGLE_FLOW_COOKIE)?.value;
  if (next && !tokenHash && !recovery) {
    store.set(GOOGLE_FLOW_COOKIE, "", { path: "/auth", maxAge: 0 });
    if (next === GOOGLE_LINKING) {
      return NextResponse.redirect(new URL(`/settings?tab=account&google=${ok ? "ok" : "failed"}`, origin));
    }
    if (!ok) return NextResponse.redirect(new URL("/login?link=google", origin));
    if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL(!ok ? "/login?link=bad" : recovery ? "/reset-password" : "/dashboard", origin));
}
