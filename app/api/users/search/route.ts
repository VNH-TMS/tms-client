import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/users/search?q=username
 * Search Keycloak users by username/email/name
 * Uses Keycloak Admin API with client credentials (service account)
 */

const KEYCLOAK_URL =
  process.env.KEYCLOAK_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ||
  'http://localhost:8081/auth';
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM || process.env.NEXT_PUBLIC_KEYCLOAK_REALM || 'tms';
const ADMIN_CLIENT_ID = process.env.KEYCLOAK_ADMIN_CLIENT_ID || 'tms-admin-cli';
const ADMIN_CLIENT_SECRET = process.env.KEYCLOAK_ADMIN_CLIENT_SECRET || '';

// Cache admin token to avoid re-fetching every request
let cachedAdminToken: string | null = null;
let tokenExpiresAt = 0;

async function getAdminToken(): Promise<string> {
  // Return cached token if still valid (with 30s buffer)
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
    const errText = await res.text();
    throw new Error(`Failed to get Keycloak admin token: ${res.status} ${errText}`);
  }

  const data = await res.json();
  cachedAdminToken = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 300) * 1000;
  return cachedAdminToken!;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q') || searchParams.get('query') || '';

  if (!query || query.length < 2) {
    return NextResponse.json([], { status: 200 });
  }

  if (!ADMIN_CLIENT_SECRET || ADMIN_CLIENT_SECRET === 'REPLACE_WITH_REAL_SECRET') {
    // Fallback: if no Keycloak admin secret configured, return empty with warning
    console.warn('[UserSearch] KEYCLOAK_ADMIN_CLIENT_SECRET not configured. Cannot search Keycloak users.');
    return NextResponse.json(
      { error: 'User search not configured. Please set KEYCLOAK_ADMIN_CLIENT_SECRET.' },
      { status: 503 },
    );
  }

  try {
    const adminToken = await getAdminToken();
    const searchUrl = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users?search=${encodeURIComponent(query)}&max=20&briefRepresentation=true`;

    const res = await fetch(searchUrl, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    if (!res.ok) {
      // If 401/403, clear cached token and retry once
      if (res.status === 401 || res.status === 403) {
        cachedAdminToken = null;
        tokenExpiresAt = 0;
        const retryToken = await getAdminToken();
        const retryRes = await fetch(searchUrl, {
          headers: { Authorization: `Bearer ${retryToken}` },
        });
        if (!retryRes.ok) {
          const errText = await retryRes.text();
          console.error(`[UserSearch] Keycloak search failed after retry: ${retryRes.status}`, errText);
          return NextResponse.json({ error: 'Failed to search users' }, { status: retryRes.status });
        }
        const retryData = await retryRes.json();
        return NextResponse.json(mapKeycloakUsers(retryData));
      }

      const errText = await res.text();
      console.error(`[UserSearch] Keycloak search failed: ${res.status}`, errText);
      return NextResponse.json({ error: 'Failed to search users' }, { status: res.status });
    }

    const users = await res.json();
    return NextResponse.json(mapKeycloakUsers(users));
  } catch (err) {
    console.error('[UserSearch] Error:', err);
    return NextResponse.json(
      { error: 'Failed to search users', details: String(err) },
      { status: 500 },
    );
  }
}

/**
 * Map Keycloak user representations to a simplified format
 */
function mapKeycloakUsers(keycloakUsers: Array<Record<string, unknown>>) {
  return keycloakUsers.map((u) => ({
    id: u.id,
    username: u.username,
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    email: u.email || '',
    name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username,
    enabled: u.enabled,
  }));
}