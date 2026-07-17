import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, getUsernameFromCookie, fetchWithTimeout } from "../lib/proxyUtils";

/**
 * API Proxy for groups
 * Server-side route that reads HttpOnly JWT cookie, extracts user ID,
 * and forwards request to tms-group backend with x-user-id header
 */

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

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
    const username = getUsernameFromCookie(request);
    const headers: Record<string, string> = {
      "x-user-id": userId,
      "Content-Type": "application/json",
    };
    if (username) {
      headers["x-user-name"] = username;
    }

    const response = await fetchWithTimeout(`${GROUP_API}/groups`, {
      headers,
    });

    const data = await response.json();

    // Defensive: if response is not ok, log and forward the error
    if (!response.ok) {
      console.error("[GroupProxy] GET non-ok response:", response.status, JSON.stringify(data).slice(0, 200));
    }

    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] GET error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Group Service timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}

// POST /api/groups → proxy to tms-group POST /groups
export async function POST(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  const username = getUsernameFromCookie(request);

  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Vui lòng đăng nhập lại" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const headers: Record<string, string> = {
      "x-user-id": userId,
      "Content-Type": "application/json",
    };
    if (username) {
      headers["x-user-name"] = username;
    }

    const response = await fetchWithTimeout(`${GROUP_API}/groups`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = await response.json();

    // Defensive: if response is not ok, log and forward the error
    if (!response.ok) {
      console.error("[GroupProxy] POST non-ok response:", response.status, JSON.stringify(data).slice(0, 200));
    }

    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] POST error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Group Service timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
