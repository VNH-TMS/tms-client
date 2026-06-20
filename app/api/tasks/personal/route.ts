import { NextRequest, NextResponse } from "next/server";

/**
 * API Proxy for personal tasks
 * Server-side route that reads HttpOnly JWT cookie, extracts user ID,
 * and forwards request to tms-task backend with x-user-id header
 */

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

function getUserIdFromCookie(request: NextRequest): string | null {
  // Try id_token first, then access_token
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
      console.warn(`[TaskProxy] Failed to parse ${name}:`, err);
    }
  }

  return null;
}

// GET /api/tasks/personal → proxy to tms-task GET /tasks/personal
export async function GET(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Vui lòng đăng nhập lại" },
      { status: 401 }
    );
  }

  const { searchParams } = request.nextUrl;
  const queryString = searchParams.toString();
  const url = `${TASK_API}/tasks/personal${queryString ? `?${queryString}` : ""}`;

  try {
    const response = await fetch(url, {
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[TaskProxy] GET error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Task Service" },
      { status: 502 }
    );
  }
}

// POST /api/tasks/personal → proxy to tms-task POST /tasks/personal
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
    const response = await fetch(`${TASK_API}/tasks/personal`, {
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
    console.error("[TaskProxy] POST error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Task Service" },
      { status: 502 }
    );
  }
}
