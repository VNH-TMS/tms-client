import { NextResponse, NextRequest } from "next/server";

/**
 * Next.js Middleware — runs server-side on every matched request.
 * Can read httpOnly cookies (unlike client-side JS).
 *
 * - /dashboard: require auth → redirect to / if no token
 * - /: if authenticated → redirect to /dashboard
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get("tms_access_token")?.value;
  const hasAuth = !!accessToken;

  // Protected routes: redirect to login if not authenticated
  if (pathname.startsWith("/dashboard")) {
    if (!hasAuth) {
      const loginUrl = new URL("/", request.url);
      // Clear any stale cookies
      const response = NextResponse.redirect(loginUrl);
      response.cookies.set("tms_access_token", "", { path: "/", maxAge: 0 });
      response.cookies.set("tms_id_token", "", { path: "/", maxAge: 0 });
      response.cookies.set("tms_refresh_token", "", { path: "/", maxAge: 0 });
      response.cookies.set("tms_user_name", "", { path: "/", maxAge: 0 });
      response.cookies.set("tms_token_exp", "", { path: "/", maxAge: 0 });
      return response;
    }
  }

  // Home page: redirect to dashboard if already authenticated
  if (pathname === "/") {
    if (hasAuth) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Only run middleware on these paths (not on API routes, static files, etc.)
  matcher: ["/", "/dashboard/:path*"],
};
