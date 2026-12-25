"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createCode } from "@/lib/oauth";
import { publicOrigin } from "@/lib/platform";
import { getUser } from "@/lib/supabase/server";
import { checkRequest, errorRedirect, readRequest } from "./request";

const origin = async () => publicOrigin(await headers());

/** "Allow": everything is checked again here; the hidden fields are not trusted. */
export async function approve(formData: FormData) {
  const r = readRequest((k) => formData.get(k));
  const iss = await origin();
  const checked = await checkRequest(r, iss);
  if (checked.kind === "fatal") redirect("/oauth/authorize");
  if (checked.kind === "redirect_error") redirect(checked.url);

  const user = await getUser();
  if (!user) redirect("/login");

  const code = await createCode({
    clientId: checked.client.id,
    clientName: checked.client.name,
    ownerId: user.id,
    redirectUri: r.redirect_uri,
    codeChallenge: r.code_challenge,
    scope: checked.scope,
    resource: r.resource,
  });
  const back = new URL(r.redirect_uri);
  back.searchParams.set("code", code);
  if (r.state) back.searchParams.set("state", r.state);
  back.searchParams.set("iss", iss);
  redirect(back.toString());
}

/** "Cancel": tell the app the user said no. */
export async function deny(formData: FormData) {
  const r = readRequest((k) => formData.get(k));
  const iss = await origin();
  const checked = await checkRequest(r, iss);
  if (checked.kind === "fatal") redirect("/dashboard");
  redirect(errorRedirect(r.redirect_uri, r.state, "access_denied", "The user did not allow access.", iss));
}
