import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../lib/proxyUtils";

/**
 * POST /api/users/by-ids
 * Lookup Keycloak users by their UUIDs directly
 * Body: { ids: string[] }
 * Returns: Record<string, { id, username, displayName }>
 */

const KEYCLOAK_URL =
  process.env.KEYCLOAK_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ||
  "https://auth.clound.io.vn/auth";
const KEYCLOAK_REALM =
  process.env.KEYCLOAK_REALM ||
  process.env.NEXT_PUBLIC_KEYCLOAK_REALM ||
  "tms";
const KEYCLOAK_SERVICE_CLIENT_ID =
  process.env.KEYCLOAK_ADMIN_CLIENT_ID ||
  process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ||
  "tms-client";
const KEYCLOAK_SERVICE_CLIENT_SECRET =
  process.env.KEYCLOAK_ADMIN_CLIENT_SECRET ||
  process.env.KEYCLOAK_CLIENT_SECRET ||
  "";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAdminToken(): Promise<string> {
  if (!KEYCLOAK_SERVICE_CLIENT_SECRET) {
    throw new Error("Keycloak service client secret is not configured");
  }

  if (cachedToken && Date.now() < cachedToken.expiresAt - 10000) {
    return cachedToken.token;
  }

  const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
  const params = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: KEYCLOAK_SERVICE_CLIENT_ID,
    client_secret: KEYCLOAK_SERVICE_CLIENT_SECRET,
  });

  const res = await fetchWithTimeout(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  }, 8000);

  if (!res.ok) {
    throw new Error(`Keycloak service-account token failed: ${res.status}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 60) * 1000,
  };
  return data.access_token;
}

export async function POST(request: NextRequest) {
  // Verify user is logged in
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const ids: string[] = body.ids;
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({});
    }

    // Limit to 20 IDs per request
    const limitedIds = ids.slice(0, 20);
    const adminToken = await getAdminToken();

    const results: Record<string, { id: string; username: string; displayName: string }> = {};

    // Fetch each user by ID from Keycloak admin API
    await Promise.all(
      limitedIds.map(async (uid) => {
        try {
          const userUrl = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users/${uid}`;
          const res = await fetchWithTimeout(userUrl, {
            headers: {
              Authorization: `Bearer ${adminToken}`,
              "Content-Type": "application/json",
            },
          }, 5000);

          if (res.ok) {
            const u = await res.json();
            const displayName = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username || u.id;
            results[uid] = {
              id: u.id,
              username: u.username || u.id, // Ensure username is never empty, fallback to id
              displayName,
            };
          }
        } catch {
          // Skip failed lookups
        }
      })
    );

    return NextResponse.json(results);
  } catch (err) {
    console.error("[UsersByIds] Error:", err);
    return NextResponse.json(
      { error: "Không thể tra cứu người dùng" },
      { status: 502 }
    );
  }
}
