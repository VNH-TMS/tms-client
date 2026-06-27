import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// PATCH /api/tasks/personal/[id]/status — change task status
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
    const response = await fetchWithTimeout(
      `${TASK_API}/tasks/personal/${params.id}/status`,
      {
        method: "PATCH",
        headers: { "x-user-id": userId, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[TaskProxy] Status PATCH error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json({ error: isTimeout ? "Timeout" : "Service unavailable" }, { status: 502 });
  }
}
