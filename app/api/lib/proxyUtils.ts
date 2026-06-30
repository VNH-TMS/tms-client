/**
 * Shared proxy utilities for API route handlers
 * - JWT token parsing for user ID extraction
 * - Fetch with timeout to prevent hanging requests
 */
import { NextRequest } from "next/server";

/** Default timeout for backend API calls (ms) */
const PROXY_TIMEOUT_MS = 5000;

/**
 * Extract userId from JWT cookie (server-side)
 */
export function getUserIdFromCookie(request: NextRequest): string | null {
  const tokenNames = ["tms_id_token", "tms_access_token"];

  for (const name of tokenNames) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;

    try {
      const parts = token.split(".");
      if (parts.length >= 2) {
        const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(Buffer.from(base64, "base64").toString());
        const userId = payload.sub || payload.user_id;
        if (userId) return userId;
      }
    } catch {
      // ignore parse errors
    }
  }

  return null;
}

/**
 * Extract username from JWT cookie (server-side)
 */
export function getUsernameFromCookie(request: NextRequest): string | null {
  const tokenNames = ["tms_id_token", "tms_access_token"];

  for (const name of tokenNames) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;

    try {
      const parts = token.split(".");
      if (parts.length >= 2) {
        const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(Buffer.from(base64, "base64").toString());
        return payload.preferred_username || payload.name || null;
      }
    } catch {
      // ignore parse errors
    }
  }

  return null;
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
