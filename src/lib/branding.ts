import type { SupabaseClient } from "@supabase/supabase-js";
import type { Branding } from "@/lib/types";

/** Loads the letterhead details for a freelancer. Works with the user's
 *  client (own profile) or the admin client (public signing page). */
export async function getBranding(supabase: SupabaseClient, userId: string, fallbackEmail = ""): Promise<Branding> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, email, business_name, phone, address, website, logo")
    .eq("id", userId)
    .maybeSingle<Branding>();

  if (data) return { ...data, email: data.email || fallbackEmail };

  // Branding columns not migrated yet: fall back to the basic profile.
  if (error) {
    const { data: basic } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", userId)
      .maybeSingle<{ full_name: string; email: string }>();
    return {
      full_name: basic?.full_name ?? "",
      email: basic?.email || fallbackEmail,
      business_name: "",
      phone: "",
      address: "",
      website: "",
      logo: null,
    };
  }
  return { full_name: "", email: fallbackEmail, business_name: "", phone: "", address: "", website: "", logo: null };
}
