import type { EmailOtpType, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { newAccountShard, shardOfEmail } from "@/lib/databases";
import { GOOGLE_FLOW_COOKIE, GOOGLE_LINKING, googleEnabled } from "@/lib/google";
import { publicOrigin } from "@/lib/platform";
import { siteUrl } from "@/lib/signing";
import { shards, type Shard } from "@/lib/shards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, currentShard, pickShard } from "@/lib/supabase/server";

/** In front of the path in the Google cookie: this login has already been sent on once. */
const SENT_ON = "sent-on:";

/**
 * Google says who someone is only after the trip, so with more than one
 * Supabase project a login can end up in the wrong one and make a new, empty
 * account there. Gives the project it belongs in, or null when it is right.
 * `open`: Google also works there.
 */
async function betterShard(user: User, here: Shard, sentOn: boolean): Promise<{ shard: Shard; open: boolean } | null> {
  const justMade = Date.now() - Date.parse(user.created_at) < 120_000 && user.identities?.length === 1 && user.identities[0].provider === "google";
  if (shards().length < 2 || !justMade || !user.email || sentOn) return null;
  const others = shards().filter((s) => s.n !== here.n);
  const known = await shardOfEmail(user.email, others);
  if (known === "unknown") return null;
  if (known) return { shard: known, open: await googleEnabled(known) };
  const emptiest = await newAccountShard();
  return emptiest.n !== here.n && (await googleEnabled(emptiest)) ? { shard: emptiest, open: true } : null;
}

/** Target of the sign-up confirmation and password reset emails, and of "Sign in with Google". Handles both the
 *  token_hash template (recommended) and the default PKCE ?code= link. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = publicOrigin(request.headers);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const shard = await currentShard();
  const supabase = await createClient();
  let google: User | null = null;
  let ok = false;
  let recovery = type === "recovery";

  if (tokenHash && type) {
    // The email may be opened on another device, which doesn't know the project: only the right one accepts it.
    for (const s of [shard, ...shards().filter((x) => x.n !== shard.n)]) {
      const { error } = await (await createClient(s)).auth.verifyOtp({ type, token_hash: tokenHash });
      ok = !error;
      if (ok) {
        await pickShard(s);
        break;
      }
    }
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    google = data.user;
    // Set by resetPasswordForEmail; the library returns it but leaves it out of its types.
    recovery = (data as { redirectType?: string | null }).redirectType === "recovery";
  }

  // Coming back from Google: continue where they started. Set by our own server action.
  const store = await cookies();
  const saved = store.get(GOOGLE_FLOW_COOKIE)?.value;
  const sentOn = Boolean(saved?.startsWith(SENT_ON));
  const next = sentOn ? saved!.slice(SENT_ON.length) : saved;
  if (next && !tokenHash && !recovery) {
    const target = ok && google && next !== GOOGLE_LINKING ? await betterShard(google, shard, sentOn) : null;
    if (target && google) {
      // The account made a moment ago is still empty; left behind, it would hide the real one.
      await supabase.auth.signOut({ scope: "local" });
      const { error } = await createAdminClient(shard).auth.admin.deleteUser(google.id);
      if (error) console.error(error);
      await pickShard(target.shard);
      if (!target.open) return NextResponse.redirect(new URL("/login?link=google", origin));
      const { data } = await (
        await createClient(target.shard)
      ).auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${siteUrl()}/auth/confirm`, queryParams: { login_hint: google.email! } },
      });
      if (data.url) {
        store.set(GOOGLE_FLOW_COOKIE, SENT_ON + next, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/auth",
          maxAge: 600,
        });
        return NextResponse.redirect(data.url);
      }
      return NextResponse.redirect(new URL("/login?link=google", origin));
    }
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
