import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "./config";

const protectedPaths = ["/dashboard", "/graduation", "/courses", "/activities", "/planner", "/settings"];

function isProtectedPath(pathname: string) {
  return protectedPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function redirectToLogin(request: NextRequest, currentResponse?: NextResponse) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  const redirectResponse = NextResponse.redirect(loginUrl);
  currentResponse?.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
}

export async function updateSupabaseSession(request: NextRequest) {
  const needsAuth = isProtectedPath(request.nextUrl.pathname);
  const config = getSupabasePublicConfig();
  if (!config) return needsAuth ? redirectToLogin(request) : NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // Verify claims and refresh cookie-backed tokens before protected pages render.
  const { data, error } = await supabase.auth.getClaims();
  if (needsAuth && (error || !data?.claims?.sub)) return redirectToLogin(request, response);

  return response;
}
