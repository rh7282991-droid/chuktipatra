import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/** Private pages say "noindex" themselves; blocking them here would keep search engines from reading that. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE}/sitemap.xml` };
}
