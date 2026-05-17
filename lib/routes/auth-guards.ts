/**
 * Paths that require a Supabase session. Keep in sync with product routes.
 */
export function isProtectedPath(pathname: string): boolean {
  if (pathname.startsWith("/profile")) return true;
  if (pathname.startsWith("/recipes/new")) return true;
  if (/^\/recipes\/[^/]+\/edit(?:\/|$)/.test(pathname)) return true;
  return false;
}

export function isAuthPath(pathname: string): boolean {
  return pathname === "/login" || pathname === "/signup";
}

/**
 * Avoid open redirects: only allow same-origin relative paths.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}
