import { NextRequest } from 'next/server';

/**
 * Decode JWT payload from a token string.
 * Returns null if the token is invalid.
 */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length >= 2 && parts[1]) {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(Buffer.from(base64, 'base64').toString('utf-8'));
    }
  } catch {
    // Invalid JWT
  }
  return null;
}

/**
 * Get the decoded JWT payload from tms cookies.
 */
function getJwtPayload(request: NextRequest): Record<string, unknown> | null {
  // Try id_token and access_token first; fall back to refresh_token
  // (Keycloak refresh tokens also contain the 'sub' claim for user ID)
  const tokenNames = ['tms_id_token', 'tms_access_token', 'tms_refresh_token'];
  for (const name of tokenNames) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;
    const payload = decodeJwtPayload(token);
    if (payload) return payload;
  }
  return null;
}

/**
 * Extract user ID (sub claim) from the tms_access_token JWT cookie.
 * Falls back to x-user-id header for backwards compatibility.
 * Returns empty string if no user ID found.
 */
export function getUserId(request: NextRequest): string {
  const payload = getJwtPayload(request);
  if (payload) {
    const userId = (payload.sub || payload.user_id) as string;
    if (userId) return userId;
  }

  // Fallback to x-user-id header (service-to-service calls)
  return request.headers.get('x-user-id') || '';
}

/**
 * Extract user name from the JWT cookie.
 * Tries preferred_username, name, given_name, email in order.
 * Falls back to x-user-name header for backwards compatibility.
 * Returns 'unknown' if no user name found.
 */
export function getUserName(request: NextRequest): string {
  const payload = getJwtPayload(request);
  if (payload) {
    const name = (payload.preferred_username ||
      payload.name ||
      payload.given_name ||
      payload.email) as string;
    if (name) return name;
  }

  // Fallback to x-user-name header (service-to-service calls)
  return request.headers.get('x-user-name') || 'unknown';
}

/**
 * Build standard headers for upstream backend requests.
 * Includes x-user-id, x-user-name, and Content-Type.
 */
export function buildUpstreamHeaders(request: NextRequest): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-user-id': getUserId(request),
    'x-user-name': getUserName(request),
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