import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';

/**
 * Extract user ID from cookie (from Keycloak JWT)
 */
export function getUserIdFromCookie(request: NextRequest): string | null {
  const cookieStore = cookies();
  const accessToken = cookieStore.get('tms_access_token')?.value;
  
  if (!accessToken) {
    return null;
  }

  try {
    // JWT format: header.payload.signature
    const parts = accessToken.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const decoded = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    return decoded.sub || null; // Keycloak uses 'sub' for user ID
  } catch (error) {
    console.error('Failed to decode JWT:', error);
    return null;
  }
}

/**
 * Extract username from cookie (from Keycloak JWT)
 */
export function getUsernameFromCookie(request: NextRequest): string | null {
  const cookieStore = cookies();
  const accessToken = cookieStore.get('tms_access_token')?.value;
  
  if (!accessToken) {
    return null;
  }

  try {
    const parts = accessToken.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const decoded = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    return decoded.preferred_username || decoded.name || null;
  } catch (error) {
    console.error('Failed to decode JWT:', error);
    return null;
  }
}

/**
 * Fetch with timeout (default 30s)
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30000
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