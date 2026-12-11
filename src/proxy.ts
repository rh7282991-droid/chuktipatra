import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip static files, images and the public signing pages/PDFs.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sign/|api/mcp|api/cron|\\.well-known|oauth/token|oauth/register|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
