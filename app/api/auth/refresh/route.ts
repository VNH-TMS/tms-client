import { NextResponse, NextRequest } from "next/server";
import { getSessionCookiePrefix, refreshAccessToken } from "../../../../lib/keycloak";

/**
 * POST /api/auth/refresh
 * Refresh the access token using the httpOnly refresh_token cookie.
 * Returns new token expiry so client can reset its auto-logout timer.
 */
export async function POST(request: NextRequest) {
  const cookiePrefix = getSessionCookiePrefix();
  const refreshToken = request.cookies.get(`${cookiePrefix}refresh_token`)?.value;

  if (!refreshToken) {
    return NextResponse.json(
      { ok: false, message: "No refresh token available" },
      { status: 401 }
    );
  }

  const result = await refreshAccessToken(refreshToken);

  if (!result.ok || !result.tokens) {
    // Refresh token is also expired or invalid → must re-login
    const response = NextResponse.json(
      { ok: false, message: result.message },
      { status: 401 }
    );
    // Clear all cookies since refresh failed
    const cookiesToClear = ["access_token", "id_token", "refresh_token", "user_name", "token_exp"];
    for (const name of cookiesToClear) {
      response.cookies.set(`${cookiePrefix}${name}`, "", { path: "/", maxAge: 0 });
    }
    return response;
  }

  const tokens = result.tokens;
  const secure = process.env.NODE_ENV === "production";

  const response = NextResponse.json({
    ok: true,
    message: "Token refreshed",
    expiresIn: tokens.expires_in,
    tokenExp: Math.floor(Date.now() / 1000) + tokens.expires_in,
  });

  // Update access token
  response.cookies.set(`${cookiePrefix}access_token`, tokens.access_token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: tokens.expires_in,
  });

  // Update refresh token (Keycloak may rotate it)
  if (tokens.refresh_token) {
    response.cookies.set(`${cookiePrefix}refresh_token`, tokens.refresh_token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: tokens.refresh_expires_in,
    });
  }

  // Update id token
  if (tokens.id_token) {
    response.cookies.set(`${cookiePrefix}id_token`, tokens.id_token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: tokens.expires_in,
    });
  }

  // Update client-readable token expiry cookie
  const expTimestamp = Math.floor(Date.now() / 1000) + tokens.expires_in;
  response.cookies.set(`${cookiePrefix}token_exp`, String(expTimestamp), {
    httpOnly: false,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: tokens.expires_in,
  });

  return response;
}
