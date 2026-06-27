import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../lib/proxyUtils";

/**
 * API Proxy for personal tasks
 * Server-side route that reads HttpOnly JWT cookie, extracts user ID,
 * and forwards request to tms-task backend with x-user-id header
 */

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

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
    const response = await fetchWithTimeout(url, {
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] GET error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Task Service timeout" : "Không thể kết nối tới Task Service" },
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
    const response = await fetchWithTimeout(`${TASK_API}/tasks/personal`, {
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
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] POST error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Task Service timeout" : "Không thể kết nối tới Task Service" },
      { status: 502 }
    );
  }
}
