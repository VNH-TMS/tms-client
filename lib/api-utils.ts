import { createHmac, timingSafeEqual } from 'node:crypto';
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

/** Read identity exclusively from middleware-signed headers. */
export function getUserId(request: NextRequest): string {
  return verifiedIdentity(request)?.sub || '';
}

/** Read username only after the signed identity has been verified. */
export function getUserName(request: NextRequest): string {
  return verifiedIdentity(request)?.name || 'unknown';
}

/** Standard upstream headers, including the current verified access token. */
export function buildUpstreamHeaders(request: NextRequest): Record<string, string> {
  const identity = verifiedIdentity(request);
  const token = request.cookies.get('tms_access_token')?.value;
  return {
    'Content-Type': 'application/json',
    ...(identity ? { 'x-user-id': identity.sub, 'x-user-name': identity.name } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * Production-safe API route logger.
 * Logs request/response info to stdout (docker logs) without exposing sensitive data.
 * - Never logs tokens, passwords, or full request bodies
 * - Logs: method, path, user ID (masked), status code, duration
 * - Errors are logged with sanitized details
 */
export class ApiLogger {
  private static maskUserId(userId: string): string {
    if (!userId || userId.length < 8) return '***';
    return userId.substring(0, 4) + '...' + userId.substring(userId.length - 4);
  }

  static request(method: string, path: string, userId: string): number {
    const start = Date.now();
    const maskedId = this.maskUserId(userId);
    console.log(
      `[API] → ${method} ${path} | user=${maskedId} | ${new Date().toISOString()}`,
    );
    return start;
  }

  static response(
    method: string,
    path: string,
    status: number,
    startTime: number,
  ): void {
    const duration = Date.now() - startTime;
    console.log(
      `[API] ← ${method} ${path} | status=${status} | ${duration}ms`,
    );
  }

  static error(
    method: string,
    path: string,
    error: unknown,
    startTime: number,
  ): void {
    const duration = Date.now() - startTime;
    const message =
      error instanceof Error ? error.message : String(error);
    // Sanitize: remove stack traces and sensitive info
    const safeMessage = message
      .replace(/at\s+.+\(.+\)/g, '') // Remove stack trace lines
      .replace(/Bearer\s+\S+/g, 'Bearer ***') // Mask tokens
      .replace(/password['":\s]+\S+/gi, 'password: ***') // Mask passwords
      .substring(0, 200); // Limit length
    console.error(
      `[API] ✗ ${method} ${path} | error="${safeMessage}" | ${duration}ms`,
    );
  }

  /**
   * Log upstream (backend) response details for debugging
   */
  static upstream(
    method: string,
    backendUrl: string,
    status: number,
    duration: number,
  ): void {
    // Strip protocol and host to avoid leaking internal URLs in production
    const path = backendUrl.replace(/^https?:\/\/[^/]+/, '');
    console.log(
      `[API] ↔ upstream ${method} ${path} | status=${status} | ${duration}ms`,
    );
  }
}