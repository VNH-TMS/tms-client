import { NextRequest } from 'next/server';

/**
 * Extract user ID (sub claim) from the tms_access_token JWT cookie.
 * Falls back to x-user-id header for backwards compatibility.
 * Returns empty string if no user ID found.
 */
export function getUserId(request: NextRequest): string {
  // Try JWT cookies first (browser requests) - check both id_token and access_token
  const tokenNames = ['tms_id_token', 'tms_access_token'];
  for (const name of tokenNames) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;
    try {
      const parts = token.split('.');
      if (parts.length >= 2 && parts[1]) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(
          Buffer.from(base64, 'base64').toString('utf-8'),
        );
        const userId = payload.sub || payload.user_id;
        if (userId) return userId;
      }
    } catch {
      // Invalid JWT, try next
    }
  }

  // Fallback to x-user-id header (service-to-service calls)
  return request.headers.get('x-user-id') || '';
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