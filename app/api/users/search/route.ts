import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../lib/proxyUtils";

/**
 * GET /api/users/search?q=keyword
 * Search Keycloak users by username/name/email
 * Returns: [{ id, username, firstName, lastName, email }]
 */

const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL || "https://auth.clound.io.vn/auth";
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "tms";
const KEYCLOAK_ADMIN_USERNAME = process.env.KEYCLOAK_ADMIN_USERNAME || "admin";
const KEYCLOAK_ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "admin";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAdminToken(): Promise<string> {
  // Return cached token if still valid
  if (cachedToken && Date.now() < cachedToken.expiresAt - 10000) {
    return cachedToken.token;
  }

  const tokenUrl = `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`;
  const params = new URLSearchParams({
    grant_type: "password",
    client_id: "admin-cli",
    username: KEYCLOAK_ADMIN_USERNAME,
    password: KEYCLOAK_ADMIN_PASSWORD,
  });

  const res = await fetchWithTimeout(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  }, 8000);

  if (!res.ok) {
    throw new Error(`Keycloak admin token failed: ${res.status}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 60) * 1000,
  };
  return data.access_token;
}

export async function GET(request: NextRequest) {
  // Verify user is logged in
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q") || "";
  if (query.length < 1) {
    return NextResponse.json([]);
  }

  try {
    const adminToken = await getAdminToken();
    
    // Try multiple search strategies for better results
    // 1. General search (searches across username, email, firstName, lastName)
    const searchUrl = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users?search=${encodeURIComponent(query)}&max=10&briefRepresentation=true`;
    // 2. Username-specific search (more precise for username matching)
    const usernameUrl = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users?username=${encodeURIComponent(query)}&exact=false&max=10&briefRepresentation=true`;

    // Execute both searches in parallel
    const [searchRes, usernameRes] = await Promise.all([
      fetchWithTimeout(searchUrl, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
      }, 5000).catch(() => null),
      fetchWithTimeout(usernameUrl, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
      }, 5000).catch(() => null)
    ]);

    let allUsers: KeycloakUser[] = [];

    // Collect users from general search
    if (searchRes?.ok) {
      const users = await searchRes.json();
      allUsers = users;
    } else if (searchRes?.status === 401) {
      // Token expired, retry
      cachedToken = null;
      const retryToken = await getAdminToken();
      const retryRes = await fetchWithTimeout(searchUrl, {
        headers: {
          Authorization: `Bearer ${retryToken}`,
          "Content-Type": "application/json",
        },
      }, 5000);
      if (retryRes.ok) {
        allUsers = await retryRes.json();
      }
    }

    // Merge with username-specific search results
    if (usernameRes?.ok) {
      const usernameUsers = await usernameRes.json();
      // Add users that aren't already in the results
      const existingIds = new Set(allUsers.map(u => u.id));
      for (const user of usernameUsers) {
        if (!existingIds.has(user.id)) {
          allUsers.push(user);
        }
      }
    }

    // Remove duplicates and limit to 10 results
    const uniqueUsers = Array.from(new Map(allUsers.map(u => [u.id, u])).values()).slice(0, 10);
    
    return NextResponse.json(uniqueUsers.map(mapUser));
  } catch (err) {
    console.error("[UserSearch] Error:", err);
    return NextResponse.json(
      { error: "Không thể tìm kiếm người dùng" },
      { status: 502 }
    );
  }
}

interface KeycloakUser {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  enabled?: boolean;
}

function mapUser(u: KeycloakUser) {
  return {
    id: u.id,
    username: u.username,
    firstName: u.firstName || "",
    lastName: u.lastName || "",
    email: u.email || "",
    displayName: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username,
  };
}

/**
 * POST /api/users/search
 * Look up users by their Keycloak UUIDs
 * Body: { ids: string[] }
 * Returns: Record<string, { id, username, displayName }>
 * 
 * Strategy: Uses the same Keycloak search API that works for GET,
 * fetches all realm users and filters by requested IDs.
 */
export async function POST(request: NextRequest) {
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

    const limitedIds = ids.slice(0, 20);
    const adminToken = await getAdminToken();
    const results: Record<string, { id: string; username: string; displayName: string }> = {};

    // Use the SAME API endpoint that works for GET search
    // Fetch all users (up to 200) and filter by requested IDs
    const listUrl = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users?max=200&briefRepresentation=true`;

    let allUsers: KeycloakUser[] = [];
    const res = await fetchWithTimeout(listUrl, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json",
      },
    }, 8000);

    if (res.ok) {
      allUsers = await res.json();
    } else if (res.status === 401) {
      // Token expired, retry
      cachedToken = null;
      const retryToken = await getAdminToken();
      const retryRes = await fetchWithTimeout(listUrl, {
        headers: {
          Authorization: `Bearer ${retryToken}`,
          "Content-Type": "application/json",
        },
      }, 8000);
      if (retryRes.ok) {
        allUsers = await retryRes.json();
      }
    }

    // Filter by requested IDs
    const idSet = new Set(limitedIds);
    for (const u of allUsers) {
      if (idSet.has(u.id)) {
        const displayName = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
        results[u.id] = { id: u.id, username: u.username, displayName };
      }
    }

    return NextResponse.json(results);
  } catch (err) {
    console.error("[UsersByIds] Error:", err);
    return NextResponse.json(
      { error: "Không thể tra cứu người dùng" },
      { status: 502 }
    );
  }
}
