import { NextResponse, NextRequest } from "next/server";
import { getSessionCookiePrefix, exchangeCodeForTokens } from "../../../../lib/keycloak";

/**
 * Callback handler after user authenticates with Keycloak
 * Keycloak redirects here with authorization code
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const kcActionStatus = searchParams.get("kc_action_status");
  const codeVerifier = request.cookies.get("pkce_code_verifier")?.value;
  const baseUrl = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, "");

  console.log("[Callback] Received parameters:", {
    hasCode: !!code,
    hasError: !!error,
    hasCodeVerifier: !!codeVerifier,
    kcActionStatus,
    baseUrl,
    origin: request.nextUrl.origin,
  });

  // Check for errors from Keycloak
  if (error || kcActionStatus === "error") {
    const message =
      errorDescription ||
      searchParams.get("error") ||
      (kcActionStatus === "error"
        ? "Registration or authentication failed"
        : "Authentication failed");

    console.error("[Callback] Auth error:", message);

    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(message)}`, baseUrl).toString()
    );
  }

  if (!code) {
    console.error("[Callback] No authorization code received");
    return NextResponse.redirect(
      new URL("/?error=No%20authorization%20code%20received", baseUrl).toString()
    );
  }

  if (!codeVerifier) {
    console.error("[Callback] Missing PKCE code_verifier from cookies");
    return NextResponse.redirect(
      new URL("/?error=Missing%20PKCE%20code%20verifier", baseUrl).toString()
    );
  }

  // Exchange code for tokens with PKCE
  const result = await exchangeCodeForTokens(code, `${baseUrl}/api/auth/callback`, codeVerifier);

  if (!result.ok) {
    console.error("[Callback] Token exchange failed:", result.message);
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(result.message)}`, baseUrl).toString()
    );
  }

  console.log("[Callback] Authentication successful, setting cookies and redirecting");

  const savedRedirect = request.cookies.get("tms_post_login_redirect")?.value || "";
  const safeRedirectPath =
    savedRedirect.startsWith("/dashboard") ||
    savedRedirect.startsWith("/chat") ||
    savedRedirect.startsWith("/notifications")
      ? savedRedirect
      : "/dashboard";

  // Redirect directly to target destination or dashboard (no flash of login page)
  const response = NextResponse.redirect(
    new URL(safeRedirectPath, baseUrl)
  );
  if (savedRedirect) {
    response.cookies.set("tms_post_login_redirect", "", { path: "/", maxAge: 0 });
  }

  // Set session cookies
  const tokens = result.tokens as Record<string, unknown>;
  const cookiePrefix = getSessionCookiePrefix();
  const secure = process.env.NODE_ENV === "production";
  const accessToken = typeof tokens.access_token === "string" ? tokens.access_token : undefined;
  const refreshToken = typeof tokens.refresh_token === "string" ? tokens.refresh_token : undefined;
  const idToken = typeof tokens.id_token === "string" ? tokens.id_token : undefined;
  const expiresIn = typeof tokens.expires_in === "number" ? tokens.expires_in : undefined;
  const refreshExpiresIn =
    typeof tokens.refresh_expires_in === "number" ? tokens.refresh_expires_in : undefined;

  if (accessToken) {
    response.cookies.set(`${cookiePrefix}access_token`, accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn,
    });

    // Set non-httpOnly cookie with token expiry timestamp for client-side auto-logout
    if (expiresIn) {
      const expTimestamp = Math.floor(Date.now() / 1000) + expiresIn;
      response.cookies.set(`${cookiePrefix}token_exp`, String(expTimestamp), {
        httpOnly: false,  // Client JS needs to read this for auto-logout timer
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: expiresIn,
      });
    }
  }

  if (refreshToken) {
    response.cookies.set(`${cookiePrefix}refresh_token`, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: refreshExpiresIn,
    });
  }

  if (idToken) {
    response.cookies.set(`${cookiePrefix}id_token`, idToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn,
    });

    // Parse id_token to extract user name (server-side, since id_token is httpOnly)
    try {
      const parts = idToken.split(".");
      if (parts[1]) {
        const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf-8"));
        const firstName = payload.given_name || "";
        const lastName = payload.family_name || "";
        const displayName = `${firstName} ${lastName}`.trim() || payload.name || payload.preferred_username || "User";

        // Set non-httpOnly cookie so client-side JS can read the user name
        response.cookies.set(`${cookiePrefix}user_name`, displayName, {
          httpOnly: false,  // Client JS needs to read this
          secure,
          sameSite: "lax",
          path: "/",
          maxAge: expiresIn,
        });
      }
    } catch (e) {
      console.error("[Callback] Failed to parse id_token for user name:", e);
    }
  }

  // Clear PKCE code_verifier cookie
  response.cookies.delete("pkce_code_verifier");

  return response;
}
