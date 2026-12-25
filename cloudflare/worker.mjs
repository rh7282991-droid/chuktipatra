/** Entry point on Cloudflare Workers. Other hosts never load this file. */
import app from "../.open-next/worker.js";
import yoga from "./yoga.wasm";

// See prepare.mjs. The app's only run-time module is yoga, so any raw bytes mean yoga.
const instantiate = WebAssembly.instantiate.bind(WebAssembly);
WebAssembly.instantiate = async (source, imports) => {
  if (source instanceof WebAssembly.Module) return instantiate(source, imports);
  return { module: yoga, instance: await instantiate(yoga, imports) };
};

/** Read by src/lib/platform.ts. */
function shareBindings(env) {
  globalThis.__cloudflareBindings = { ASSETS: env.ASSETS, IMAGES: env.IMAGES };
}

export default {
  fetch(request, env, ctx) {
    shareBindings(env);
    return app.fetch(request, env, ctx);
  },

  /** The daily reminder run ("triggers" in wrangler.jsonc). */
  async scheduled(_event, env, ctx) {
    shareBindings(env);
    const origin = /^https?:\/\//.test(env.NEXT_PUBLIC_SITE_URL ?? "") ? env.NEXT_PUBLIC_SITE_URL : "https://cron.local";
    const res = await app.fetch(
      new Request(new URL("/api/cron/reminders", origin), { headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` } }),
      env,
      ctx,
    );
    // Shows up as a failed run in the dashboard instead of passing quietly.
    if (!res.ok) throw new Error(`Reminder run failed: ${res.status} ${await res.text()}`);
  },
};
