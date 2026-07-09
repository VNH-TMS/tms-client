import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

// GET /api/tasks/groups?groupId=xxx → proxy to tms-task GET /tasks/groups?groupId=xxx
export async function GET(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");

  if (!groupId) {
    return NextResponse.json(
      { error: "groupId is required" },
      { status: 400 }
    );
  }

  try {
    const res = await fetchWithTimeout(
      `${TASK_API}/tasks/groups?groupId=${groupId}`,
      {
        headers: {
          "x-user-id": userId,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error(
      "[TaskGroupProxy] GET error:",
      isTimeout ? "TIMEOUT" : err
    );
    return NextResponse.json(
      {
        error: isTimeout
          ? "Timeout"
          : "Không thể kết nối tới Task Service",
      },
      { status: 502 }
    );
  }
}