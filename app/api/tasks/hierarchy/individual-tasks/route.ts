import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const TASK_API = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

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

    // Map frontend field names to backend DTO field names
    // Backend DTO: { title, description, subtaskId, assignedTo, requiresEvidence }
    const backendBody: Record<string, unknown> = {
      title: body.title,
      subtaskId: body.subtaskId,
      // Map assigneeId -> assignedTo (frontend sends assigneeId, backend expects assignedTo)
      assignedTo: body.assignedTo || body.assigneeId,
    };
    if (body.description !== undefined) backendBody.description = body.description;
    if (body.requiresEvidence !== undefined) backendBody.requiresEvidence = body.requiresEvidence;
    if (body.startDate !== undefined) backendBody.startDate = body.startDate || null;
    if (body.dueDate !== undefined) backendBody.dueDate = body.dueDate || null;

    const res = await fetchWithTimeout(`${TASK_API}/tasks/hierarchy/individual-tasks`, {
      method: "POST",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(backendBody),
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