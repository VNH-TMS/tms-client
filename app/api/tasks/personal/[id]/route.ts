import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// GET /api/tasks/personal/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const response = await fetchWithTimeout(`${TASK_API}/tasks/personal/${params.id}`, {
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] GET by ID error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json({ error: isTimeout ? "Timeout" : "Service unavailable" }, { status: 502 });
  }
}

// PATCH /api/tasks/personal/[id] — update task
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const response = await fetchWithTimeout(`${TASK_API}/tasks/personal/${params.id}`, {
      method: "PATCH",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] PATCH error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json({ error: isTimeout ? "Timeout" : "Service unavailable" }, { status: 502 });
  }
}

// DELETE /api/tasks/personal/[id] — delete task
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const response = await fetchWithTimeout(`${TASK_API}/tasks/personal/${params.id}`, {
      method: "DELETE",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
    });

    if (response.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] DELETE error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json({ error: isTimeout ? "Timeout" : "Service unavailable" }, { status: 502 });
  }
}
