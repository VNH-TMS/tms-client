import { NextResponse, NextRequest } from "next/server";

/**
 * Parse JWT token and check if it's expired.
 * Returns true if token exists AND is still valid.
 */
function isTokenValid(token: string | undefined): boolean {
  if (!token) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return false;

    // Decode JWT payload (base64url → base64 → JSON)
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      Buffer.from(base64, "base64").toString("utf-8")
    );

    // Check expiry: exp is Unix timestamp in seconds
    if (payload.exp) {
      const nowSec = Math.floor(Date.now() / 1000);
      // Add 5 second buffer to account for clock skew
      return nowSec < payload.exp - 5;
    }

    // No exp claim → treat as valid
    return true;
  } catch {
    // Invalid JWT → treat as expired
    return false;
  }
}

/**
 * Clear all auth cookies
 */
function clearAuthCookies(response: NextResponse): void {
  const cookies = [
    "tms_access_token",
    "tms_id_token",
    "tms_refresh_token",
    "tms_user_name",
    "tms_token_exp",
  ];
  for (const name of cookies) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
}

/**
 * Next.js Middleware — runs server-side on every matched request.
 * Checks httpOnly JWT cookies and validates token expiry.
 *
 * - /dashboard: require valid token OR refresh token → redirect to / if both missing/expired
 * - /: if valid token → redirect to /dashboard
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken = request.cookies.get("tms_access_token")?.value;
  const refreshToken = request.cookies.get("tms_refresh_token")?.value;
  const tokenValid = isTokenValid(accessToken);

  // Protected routes: redirect to login if no valid token AND no refresh token
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/chat") || pathname.startsWith("/notifications")) {
    if (!tokenValid) {
      // If we still have a refresh token, let the page load so client-side can refresh
      if (refreshToken) {
        return NextResponse.next();
      }
      // No refresh token either → must re-login
      const loginUrl = new URL("/", request.url);
      const response = NextResponse.redirect(loginUrl);
      clearAuthCookies(response);
      return response;
    }
  }

  // Home page: redirect to dashboard if authenticated
  if (pathname === "/") {
    if (tokenValid) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/chat/:path*", "/notifications/:path*"],
};
