import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Target of the sign-up confirmation and password reset emails. Handles both the
 *  token_hash template (recommended) and the default PKCE ?code= link. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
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

  return NextResponse.redirect(new URL(!ok ? "/login?link=bad" : recovery ? "/reset-password" : "/dashboard", origin));
}
