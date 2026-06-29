import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// PATCH /api/tasks/groups/[id] → update group task
// DELETE /api/tasks/groups/[id] → delete group task
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    const body = await request.json();
    const res = await fetchWithTimeout(`${TASK_API}/tasks/groups/${id}`, {
      method: "PATCH",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[GroupTaskProxy] PATCH error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  try {
    const res = await fetchWithTimeout(`${TASK_API}/tasks/groups/${id}`, {
      method: "DELETE",
      headers: { "x-user-id": userId },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[GroupTaskProxy] DELETE error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}
