import { NextResponse, NextRequest } from "next/server";
import { randomBytes } from "crypto";

const KEYCLOAK_URL =
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://auth.clound.io.vn/auth"
    : "http://localhost:8080");
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "tms";
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "tms-client";
const APP_BASE_URL = process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_URL;

/**
 * Generate PKCE code_challenge from code_verifier
 */
function generatePKCE(): { codeVerifier: string; codeChallenge: string } {
  // Generate random code_verifier (43-128 characters)
  const codeVerifier = randomBytes(32)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");

  // Create SHA256 hash of code_verifier
  const crypto = require("crypto");
  const hash = crypto.createHash("sha256").update(codeVerifier).digest("base64");
  const codeChallenge = hash.replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");

  return { codeVerifier, codeChallenge };
}

/**
 * Start OAuth flow with PKCE
 * Generates PKCE parameters and returns authorization URL
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const action = searchParams.get("action") || "login"; // "login" or "register"
  const baseUrl = (APP_BASE_URL || request.nextUrl.origin).replace(/\/$/, "");
  const redirectUri = searchParams.get("redirectUri") || `${baseUrl}/api/auth/callback`;

  // Generate PKCE
  const { codeVerifier, codeChallenge } = generatePKCE();

  // Create authorization URL
  const authParams = new URLSearchParams();
  authParams.append("client_id", KEYCLOAK_CLIENT_ID);
  authParams.append("redirect_uri", redirectUri);
  authParams.append("response_type", "code");
  authParams.append("scope", "openid profile email");
  authParams.append("code_challenge", codeChallenge);
  authParams.append("code_challenge_method", "S256");

  if (action === "register") {
    authParams.append("kc_action", "register");
  } else {
    authParams.append("prompt", "login");
  }

  const authUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth?${authParams.toString()}`;

  // Create response with authorization URL
  const response = NextResponse.json({ authUrl });

  // Store code_verifier in secure HTTP-only cookie
  response.cookies.set("pkce_code_verifier", codeVerifier, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10 minutes
  });

  return response;
}
