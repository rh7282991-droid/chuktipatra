import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";
import { publicOrigin } from "@/lib/platform";

const PROTECTED = ["/dashboard", "/contracts", "/clients", "/pipeline", "/proposals", "/tasks", "/invoices", "/settings"];
const AUTH_PAGES = ["/login", "/signup"];

/** Refreshes the Supabase session cookie on every request and
 *  redirects between auth pages and the protected area. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    supabaseUrl(),
    supabaseAnonKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() refreshes an expired session and verifies the token locally
  // (ES256 public key, cached), so most requests make no call to Supabase.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  const path = request.nextUrl.pathname;

  if (!user && PROTECTED.some((p) => path.startsWith(p))) {
    return NextResponse.redirect(new URL("/login", publicOrigin(request.headers)));
  }

  if (user && AUTH_PAGES.some((p) => path.startsWith(p))) {
    const next = request.nextUrl.searchParams.get("next");
    // Back to where they were going (e.g. an OAuth consent screen), else the dashboard.
    const target = next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard";
    return NextResponse.redirect(new URL(target, publicOrigin(request.headers)));
  }

  return response;
}
