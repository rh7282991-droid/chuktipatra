import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is made per request and nothing is cached between requests,
// so no R2, KV or D1 storage is needed.
export default defineCloudflareConfig({});
