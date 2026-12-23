import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';

function verifiedIdentity(request: NextRequest): { sub: string; name: string } | null {
  const sub = request.headers.get('x-verified-sub') || '';
  const signature = request.headers.get('x-verified-sig') || '';
  const secret = process.env.BFF_INTERNAL_HMAC_SECRET || '';
  if (!sub || !signature || !secret || !/^[a-f0-9]{64}$/i.test(signature)) return null;
  const expected = createHmac('sha256', secret).update(sub).digest();
  const supplied = Buffer.from(signature, 'hex');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return { sub, name: request.headers.get('x-verified-name') || 'unknown' };
}

/** Synchronous signed identity helpers retained for existing route handlers. */
export function getUserIdFromCookie(request: NextRequest): string | null {
  return verifiedIdentity(request)?.sub || null;
}

export function getUsernameFromCookie(request: NextRequest): string | null {
  return verifiedIdentity(request)?.name || null;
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

  const headers = new Headers(options.headers);
  if (!headers.has('Authorization')) {
    try {
      const token = cookies().get('tms_access_token')?.value;
      if (token) headers.set('Authorization', `Bearer ${token}`);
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