import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { getSupabasePublicConfig } from "@/lib/env/supabase-public";
import {
  isAuthPath,
  isProtectedPath,
  safeNextPath,
} from "@/lib/routes/auth-guards";

function forwardAuthCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie.name, cookie.value);
  });
}

/**
 * Refreshes the Supabase session and forwards updated auth cookies on the response.
 * Use from Next.js `proxy.ts` so Server Components receive a valid session.
 */
export async function updateSession(request: NextRequest) {
  const { url, anonKey } = getSupabasePublicConfig();
  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? null;

  const pathname = request.nextUrl.pathname;

  if (isProtectedPath(pathname) && !userId) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(loginUrl);
    forwardAuthCookies(supabaseResponse, redirect);
    return redirect;
  }

  if (isAuthPath(pathname) && userId) {
    const next = safeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/",
    );
    const homeUrl = new URL(next, request.url);
    const redirect = NextResponse.redirect(homeUrl);
    forwardAuthCookies(supabaseResponse, redirect);
    return redirect;
  }

  return supabaseResponse;
}
