/**
 * Shared proxy utilities for API route handlers
 * - Signed identity extraction from middleware-verified headers
 * - Fetch with timeout to prevent hanging requests
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

/** Default timeout for backend API calls (ms) */
const PROXY_TIMEOUT_MS = 5000;

/** Verify middleware-signed identity headers synchronously; never fall back to cookies. */
function getVerifiedIdentity(request: NextRequest): { sub: string; name: string } | null {
  const sub = request.headers.get("x-verified-sub") || "";
  const name = request.headers.get("x-verified-name") || "";
  const signature = request.headers.get("x-verified-sig") || "";
  const secret = process.env.BFF_INTERNAL_HMAC_SECRET || "";
  if (!sub || !signature || !secret || !/^[a-f0-9]{64}$/i.test(signature)) return null;
  const expected = createHmac("sha256", secret).update(sub).digest();
  const supplied = Buffer.from(signature, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return { sub, name: name || "unknown" };
}

export function getUserIdFromCookie(request: NextRequest): string {
  return getVerifiedIdentity(request)?.sub || "";
}

export function getUsernameFromCookie(request: NextRequest): string {
  return getVerifiedIdentity(request)?.name || "";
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

  const headers = new Headers(options?.headers);
  if (!headers.has("Authorization")) {
    try {
      const token = cookies().get("tms_access_token")?.value;
      if (token) headers.set("Authorization", `Bearer ${token}`);
    } catch {
      // Called outside Next.js request context
    }
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}
