/**
 * Shared proxy utilities for API route handlers
 * - Signed identity extraction from middleware-verified headers
 * - Fetch with timeout to prevent hanging requests
 */
import { NextRequest } from "next/server";
import { verifyIdentitySignature } from "../../../lib/auth-utils";

/** Default timeout for backend API calls (ms) */
const PROXY_TIMEOUT_MS = 5000;

/**
 * Verify middleware-signed identity headers; retain the legacy function signature.
 * Missing or invalid identity is an authentication failure, never a cookie fallback.
 */
async function getVerifiedIdentity(request: NextRequest) {
  const sub = request.headers.get("x-verified-sub") || "";
  const name = request.headers.get("x-verified-name") || "";
  const signature = request.headers.get("x-verified-sig") || "";
  const identity = await verifyIdentitySignature(sub, name, signature);
  if (!identity) {
    const error = new Error("Unauthorized: missing or invalid verified identity");
    Object.assign(error, { status: 401 });
    throw error;
  }
  return identity;
}

export async function getUserIdFromCookie(request: NextRequest): Promise<string> {
  return (await getVerifiedIdentity(request)).sub;
}

export async function getUsernameFromCookie(request: NextRequest): Promise<string> {
  return (await getVerifiedIdentity(request)).name;
}

/**
 * Fetch with AbortController timeout
 * Prevents requests from hanging when backend is unavailable
 */
export async function fetchWithTimeout(
  url: string,
  options?: RequestInit,
  timeoutMs: number = PROXY_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}
