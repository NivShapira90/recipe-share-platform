import { createClient } from "@/lib/supabase/server";

/**
 * Ensures a profile row exists (e.g. user created before the auth trigger ran).
 */
export async function ensureProfileRow(user: {
  id: string;
  email?: string | null;
}) {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) return;

  const fallbackName =
    user.email?.split("@")[0] ?? "RecipeShare user";

  await supabase.from("profiles").insert({
    id: user.id,
    display_name: fallbackName,
  });
}
