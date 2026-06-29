import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// POST /api/tasks/groups → create group task
// GET /api/tasks/groups?groupId=xxx → list group tasks
export async function POST(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const res = await fetchWithTimeout(`${TASK_API}/tasks/groups`, {
      method: "POST",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[GroupTaskProxy] POST error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}

export async function GET(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const groupId = request.nextUrl.searchParams.get("groupId");
  if (!groupId) return NextResponse.json({ error: "groupId required" }, { status: 400 });

  try {
    const res = await fetchWithTimeout(
      `${TASK_API}/tasks/groups?groupId=${groupId}`,
      { headers: { "x-user-id": userId } },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[GroupTaskProxy] GET error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}
