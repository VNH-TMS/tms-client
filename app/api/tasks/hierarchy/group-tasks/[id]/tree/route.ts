import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../../../lib/proxyUtils";

const TASK_API = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * GET /api/tasks/hierarchy/group-tasks/:id/tree
 * Get full 3-tier hierarchy tree for a group task
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const slim = request.nextUrl.searchParams.get("slim");
    const qs = slim ? `?slim=${encodeURIComponent(slim)}` : "";
    const res = await fetchWithTimeout(
      `${TASK_API}/tasks/hierarchy/group-tasks/${params.id}/tree${qs}`,
      {
        method: "GET",
        cache: "no-store",
        headers: {
          "x-user-id": userId,
        },
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[HierarchyProxy] GET tree error:", err);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }
}