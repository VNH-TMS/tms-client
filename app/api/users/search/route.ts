import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie } from '@/lib/proxyUtils';

/**
 * GET /api/users/search?q=username
 * Search Keycloak users by username/email/name.
 *
 * Strategy (in order):
 *   1. Use the caller's own Keycloak access token (from tms_access_token cookie).
 *      Works when the user has the realm-management "view-users" role.
 *   2. Fall back to a service-account client_credentials grant when
 *      KEYCLOAK_ADMIN_CLIENT_SECRET is set to a real value.
 */

const KEYCLOAK_URL = (
  process.env.KEYCLOAK_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ||
  (process.env.KEYCLOAK_ISSUER
    ? process.env.KEYCLOAK_ISSUER.replace(/\/realms\/[^/]+\/?$/, '')
    : 'https://auth.clound.io.vn/auth')
).replace(/\/$/, '');
const KEYCLOAK_REALM =
  process.env.KEYCLOAK_REALM || process.env.NEXT_PUBLIC_KEYCLOAK_REALM || 'tms';
const ADMIN_CLIENT_ID =
  process.env.KEYCLOAK_ADMIN_CLIENT_ID ||
  process.env.KEYCLOAK_CLIENT_ID ||
  process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ||
  'tms-client';
const ADMIN_CLIENT_SECRET =
  process.env.KEYCLOAK_ADMIN_CLIENT_SECRET ||
  process.env.KEYCLOAK_CLIENT_SECRET ||
  '';

// ── Service-account token cache ──────────────────────────────────────────────
let cachedAdminToken: string | null = null;
let tokenExpiresAt = 0;

async function getServiceAccountToken(): Promise<string | null> {
  const isPlaceholder =
    !ADMIN_CLIENT_SECRET ||
    ADMIN_CLIENT_SECRET === 'REPLACE_WITH_REAL_SECRET' ||
    ADMIN_CLIENT_SECRET.trim() === '';

  if (isPlaceholder) return null;

  // Return cached token if still valid (30 s buffer)
  if (cachedAdminToken && Date.now() < tokenExpiresAt - 30_000) {
    return cachedAdminToken;
  }

  const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: ADMIN_CLIENT_ID,
      client_secret: ADMIN_CLIENT_SECRET,
    }),
  });

  if (!res.ok) {
    console.warn(
      `[UserSearch] Service-account token request failed: ${res.status}`,
    );
    return null;
  }

  const data = await res.json();
  cachedAdminToken = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 300) * 1000;
  return cachedAdminToken!;
}

// ── Helper: call Keycloak users search API ───────────────────────────────────
async function searchKeycloakUsers(
  token: string,
  query: string,
): Promise<{ users: Array<Record<string, unknown>>; status: number }> {
  const url = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users?search=${encodeURIComponent(query)}&max=20&briefRepresentation=true`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    return { users: [], status: res.status };
  }

  const users = await res.json();
  return { users, status: 200 };
}

// ── Map Keycloak representation → slim object ─────────────────────────────────
function mapKeycloakUsers(raw: Array<Record<string, unknown>>) {
  return raw
    .filter((u) => {
      const uname = typeof u.username === 'string' ? u.username : '';
      if (!uname || uname.startsWith('service-account-')) return false;
      if (u.enabled === false) return false;
      return true;
    })
    .map((u) => {
      const fullName =
        [u.firstName, u.lastName].filter(Boolean).join(' ').trim() ||
        (u.username as string);
      return {
        id: u.id,
        username: u.username,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        email: u.email || '',
        name: fullName,
        displayName: fullName,
        enabled: u.enabled,
      };
    });
}

// ── Route handler ─────────────────────────────────────────────────────────────
export async function GET(request: NextRequest) {
  const query = (
    request.nextUrl.searchParams.get('q') ||
    request.nextUrl.searchParams.get('query') ||
    ''
  ).trim();

  if (!query || query.length < 1) {
    return NextResponse.json([], { status: 200 });
  }

  // ── Strategy 1: use the caller's own access token after middleware auth ────
  const userId = getUserIdFromCookie(request);
  const userToken = userId ? request.cookies.get('tms_access_token')?.value : undefined;

  if (userToken) {
    const { users, status } = await searchKeycloakUsers(userToken, query);

    if (status === 200) {
      return NextResponse.json(mapKeycloakUsers(users));
    }

    // 401/403 → user token is not allowed to view users; fall through to
    // service account. Any other unexpected error: also fall through.
    console.warn(
      `[UserSearch] User-token search returned ${status}; trying service account…`,
    );
  }

  // ── Strategy 2: service-account token ─────────────────────────────────────
  try {
    const adminToken = await getServiceAccountToken();

    if (!adminToken) {
      console.warn(
        '[UserSearch] No service account configured and user token failed. ' +
          'Set KEYCLOAK_ADMIN_CLIENT_SECRET or grant the "view-users" role to your realm users.',
      );
      // Return empty list rather than a hard error — the UI will just show no suggestions.
      return NextResponse.json([], { status: 200 });
    }

    const { users, status } = await searchKeycloakUsers(adminToken, query);

    if (status === 200) {
      return NextResponse.json(mapKeycloakUsers(users));
    }

    // Token expired between fetch and use — clear cache and retry once
    if (status === 401) {
      cachedAdminToken = null;
      tokenExpiresAt = 0;
      const freshToken = await getServiceAccountToken();
      if (freshToken) {
        const retry = await searchKeycloakUsers(freshToken, query);
        if (retry.status === 200) {
          return NextResponse.json(mapKeycloakUsers(retry.users));
        }
      }
    }

    console.error(`[UserSearch] Service-account search failed: ${status}`);
    return NextResponse.json([], { status: 200 });
  } catch (err) {
    console.error('[UserSearch] Unexpected error:', err);
    // Degrade gracefully — don't expose internals, just return empty list
    return NextResponse.json([], { status: 200 });
  }
}