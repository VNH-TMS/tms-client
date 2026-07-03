import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "../../../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

/**
 * GET /api/tasks/hierarchy/subtasks/:id/individual-tasks
 * Get all individual tasks for a subtask
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const res = await fetchWithTimeout(
      `${TASK_API}/tasks/hierarchy/subtasks/${params.id}/individual-tasks`,
      {
        method: "GET",
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("[HierarchyProxy] GET individual-tasks error:", err);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }
}