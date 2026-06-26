import { NextRequest, NextResponse } from "next/server";

/**
 * API Proxy for groups
 * Server-side route that reads HttpOnly JWT cookie, extracts user ID,
 * and forwards request to tms-group backend with x-user-id header
 */

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

function getUserIdFromCookie(request: NextRequest): string | null {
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
    } catch (err) {
      console.warn(`[GroupProxy] Failed to parse ${name}:`, err);
    }
  }

  return null;
}

// GET /api/groups → proxy to tms-group GET /groups
export async function GET(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Vui lòng đăng nhập lại" },
      { status: 401 }
    );
  }

  try {
    const response = await fetch(`${GROUP_API}/groups`, {
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] GET error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}

// POST /api/groups → proxy to tms-group POST /groups
export async function POST(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Vui lòng đăng nhập lại" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const response = await fetch(`${GROUP_API}/groups`, {
      method: "POST",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] POST error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
