import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/** The pages anyone can open without an account. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/signup", "/login"].map((path) => ({ url: `${SITE}${path}` }));
}
