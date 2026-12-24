import { NextResponse, NextRequest } from "next/server";
import { errors as joseErrors } from "jose";
import { signIdentity, verifyAccessToken } from "./lib/auth-utils";

/** Public auth endpoints excluded from JWT verification. */
const AUTH_BYPASS_PATHS = new Set([
  "/api/auth/start", "/api/auth/callback", "/api/auth/login",
  "/api/auth/register", "/api/auth/refresh", "/api/auth/logout", "/api/health",
]);

function clearAuthCookies(response: NextResponse): void {
  for (const name of ["tms_access_token", "tms_id_token", "tms_refresh_token", "tms_user_name", "tms_token_exp"]) response.cookies.set(name, "", { path: "/", maxAge: 0 });
}

async function refreshAccessToken(token: string) {
  const tokenUrl = process.env.KEYCLOAK_TOKEN_URL;
  if (!tokenUrl) return null;
  const form = new URLSearchParams({ grant_type: "refresh_token", client_id: process.env.KEYCLOAK_CLIENT_ID || process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "tms-client", refresh_token: token });
  const clientSecret = process.env.KEYCLOAK_CLIENT_SECRET;
  if (clientSecret) form.set("client_secret", clientSecret);
  try {
    const response = await fetch(tokenUrl, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form });
    if (!response.ok) { console.error(JSON.stringify({ where: "refresh", status: response.status })); return null; }
    const tokens = await response.json();
    return typeof tokens.access_token === "string" ? tokens as { access_token: string; refresh_token?: string; expires_in?: number } : null;
  } catch (error) { console.error(JSON.stringify({ where: "refresh", errName: error instanceof Error ? error.name : "Unknown" })); return null; }
}

async function verifiedResponse(request: NextRequest, token: string, refreshed?: { access_token: string; refresh_token?: string; expires_in?: number }) {
  let identity;
  try { identity = await verifyAccessToken(token); }
  catch (error) {
    const e = error as { name?: string; code?: string; claim?: string; payload?: Record<string, unknown> };
    let payload: Record<string, unknown> = {};
    try { const encoded = (token.split(".")[1] || "").replace(/-/g, "+").replace(/_/g, "/"); payload = JSON.parse(atob(encoded)); } catch {}
    console.error(JSON.stringify({ where: "jwtVerify", errName: e.name || "Unknown", errCode: e.code || "", claim: e.name === "JWTClaimValidationFailed" ? e.claim || "" : "", azpSeen: typeof payload.azp === "string" ? payload.azp : "", expDelta: typeof payload.exp === "number" ? payload.exp - Math.floor(Date.now() / 1000) : null }));
    throw error;
  }
  const signatureHex = await signIdentity(identity.sub);
  const headers = new Headers(request.headers);
  for (const name of ["x-user-id", "x-user-name", "x-verified-sub", "x-verified-name", "x-verified-sig"]) headers.delete(name);
  headers.set("x-verified-sub", identity.sub);
  headers.set("x-verified-name", identity.name);
  headers.set("x-verified-sig", signatureHex);
  if (refreshed) {
    request.cookies.set("tms_access_token", refreshed.access_token);
    if (refreshed.refresh_token) request.cookies.set("tms_refresh_token", refreshed.refresh_token);
    const cookies = (headers.get("cookie") || "").split(";").map(x => x.trim()).filter(x => x && !/^(tms_access_token|tms_refresh_token)=/.test(x));
    cookies.push(`tms_access_token=${refreshed.access_token}`);
    if (refreshed.refresh_token) cookies.push(`tms_refresh_token=${refreshed.refresh_token}`);
    headers.set("cookie", cookies.join("; "));
  }
  const response = NextResponse.next({ request: { headers } });
  if (refreshed) {
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("tms_access_token", refreshed.access_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: refreshed.expires_in || 300 });
    if (refreshed.refresh_token) response.cookies.set("tms_refresh_token", refreshed.refresh_token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 2592000 });
  }
  return response;
}

export async function middleware(request: NextRequest) {
  for (const name of ["x-user-id", "x-user-name", "x-verified-sub", "x-verified-name", "x-verified-sig"]) request.headers.delete(name);
  const { pathname } = request.nextUrl;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");
  if (isApi && AUTH_BYPASS_PATHS.has(pathname)) return NextResponse.next();
  const missingEnv = isApi ? ["BFF_INTERNAL_HMAC_SECRET", "KEYCLOAK_ISSUER", "KEYCLOAK_JWKS_URL"].filter(name => !process.env[name]) : [];
  if (missingEnv.length) {
    console.error(`[auth] Missing required environment variables: ${missingEnv.join(", ")}`);
    return NextResponse.json({ error: "Authentication configuration is incomplete", missing: missingEnv }, { status: 500 });
  }
  if (isApi) {
    const access = request.cookies.get("tms_access_token")?.value;
    if (access) {
      try { return await verifiedResponse(request, access); }
      catch (error) {
        if (!(error instanceof joseErrors.JWTExpired)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }
    const refresh = request.cookies.get("tms_refresh_token")?.value;
    if (!access) console.error(JSON.stringify({ where: "auth", reason: "no_cookie" }));
    if (refresh) {
      const tokens = await refreshAccessToken(refresh);
      if (tokens) { try { return await verifiedResponse(request, tokens.access_token, tokens); } catch { /* Return 401. */ } }
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const access = request.cookies.get("tms_access_token")?.value;
  let tokenValid = false;
  if (access) { try { await verifyAccessToken(access); tokenValid = true; } catch { tokenValid = false; } }
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/chat") || pathname.startsWith("/notifications")) {
    if (!tokenValid) {
      if (request.cookies.get("tms_refresh_token")?.value) return NextResponse.next();
      const response = NextResponse.redirect(new URL("/", request.url));
      clearAuthCookies(response);
      const returnPath = `${pathname}${request.nextUrl.search || ""}`;
      response.cookies.set("tms_post_login_redirect", returnPath, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 900,
      });
      return response;
    }
  }
  if (pathname === "/" && tokenValid) return NextResponse.redirect(new URL("/dashboard", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/", "/dashboard/:path*", "/chat/:path*", "/notifications/:path*", "/api/:path*"] };
