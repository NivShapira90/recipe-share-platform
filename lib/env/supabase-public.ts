/**
 * Public Supabase configuration (safe for client and server).
 * Supports legacy anon key or newer publishable key naming.
 */
export function getSupabasePublicConfig(): {
  url: string | undefined;
  anonKey: string | undefined;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabasePublicConfig();
  return Boolean(url && anonKey);
}
