import { NextRequest, NextResponse } from "next/server";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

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
      console.warn(`[TaskProxy] Failed to parse ${name}:`, err);
    }
  }

  return null;
}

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
    const response = await fetch(`${TASK_API}/tasks/personal/${params.id}`, {
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[TaskProxy] GET by ID error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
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
    const response = await fetch(`${TASK_API}/tasks/personal/${params.id}`, {
      method: "PATCH",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[TaskProxy] PATCH error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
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
    const response = await fetch(`${TASK_API}/tasks/personal/${params.id}`, {
      method: "DELETE",
      headers: { "x-user-id": userId, "Content-Type": "application/json" },
    });

    if (response.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[TaskProxy] DELETE error:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}
