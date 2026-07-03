import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

/**
 * POST /api/tasks/hierarchy/individual-tasks
 * Create an individual task (Level 3) under a subtask
 */
export async function POST(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const res = await fetchWithTimeout(`${TASK_API}/tasks/hierarchy/individual-tasks`, {
      method: "POST",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[HierarchyProxy] POST individual-tasks error:", err);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }
}