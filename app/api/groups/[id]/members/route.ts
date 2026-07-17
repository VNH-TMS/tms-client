import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, getUsernameFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

// GET /api/groups/:id/members → proxy to tms-group GET /groups/:id/members
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const username = getUsernameFromCookie(request);
    const headers: Record<string, string> = {
      "x-user-id": userId,
      "Content-Type": "application/json",
    };
    if (username) {
      headers["x-user-name"] = username;
    }

    const response = await fetchWithTimeout(`${GROUP_API}/groups/${id}/members`, {
      headers,
    });

    const data = await response.json();

    // Defensive: if response is not ok, log for debugging
    if (!response.ok) {
      console.error("[GroupProxy] GET members non-ok response:", response.status, JSON.stringify(data).slice(0, 200));
    }

    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] GET members error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}

// POST /api/groups/:id/members → proxy to tms-group POST /groups/:id/members
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const username = getUsernameFromCookie(request);
    const body = await request.json();
    const headers: Record<string, string> = {
      "x-user-id": userId,
      "Content-Type": "application/json",
    };
    if (username) {
      headers["x-user-name"] = username;
    }

    const response = await fetchWithTimeout(`${GROUP_API}/groups/${id}/members`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = await response.json();

    // Defensive: if response is not ok, log for debugging
    if (!response.ok) {
      console.error("[GroupProxy] POST members non-ok response:", response.status, JSON.stringify(data).slice(0, 200));
    }

    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] POST members error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
