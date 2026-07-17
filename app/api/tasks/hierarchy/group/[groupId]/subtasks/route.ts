import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../../../lib/proxyUtils";

const TASK_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

/**
 * GET /api/tasks/hierarchy/group/:groupId/subtasks
 * Convenience route: fetches group tasks for the group, then returns subtasks of the first group task
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { groupId: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Step 1: Get group tasks for this group
    const groupTasksRes = await fetchWithTimeout(
      `${TASK_API}/tasks/groups?groupId=${params.groupId}`,
      {
        method: "GET",
        headers: { "x-user-id": userId },
      }
    );

    if (!groupTasksRes.ok) {
      console.error(`[HierarchyProxy] GET group tasks failed: status=${groupTasksRes.status}`);
      return NextResponse.json(
        { error: "Failed to fetch group tasks" },
        { status: groupTasksRes.status }
      );
    }

    const groupTasksRaw = await groupTasksRes.json();

    // Backend may return { data: [...], meta: {...} } or a raw array
    const groupTasks = Array.isArray(groupTasksRaw)
      ? groupTasksRaw
      : Array.isArray(groupTasksRaw?.data)
        ? groupTasksRaw.data
        : null;

    if (!groupTasks) {
      console.error("[HierarchyProxy] GET group tasks returned unexpected format:", JSON.stringify(groupTasksRaw).slice(0, 200));
      return NextResponse.json([], { status: 200 });
    }

    if (groupTasks.length === 0) {
      // No group tasks yet, return empty array
      return NextResponse.json([], { status: 200 });
    }

    // Step 2: Get subtasks for the first group task
    const groupTaskId = groupTasks[0].id;
    if (!groupTaskId) {
      console.error("[HierarchyProxy] First group task has no id:", JSON.stringify(groupTasks[0]).slice(0, 200));
      return NextResponse.json([], { status: 200 });
    }

    const subtasksRes = await fetchWithTimeout(
      `${TASK_API}/tasks/hierarchy/group-tasks/${groupTaskId}/subtasks`,
      {
        method: "GET",
        headers: { "x-user-id": userId },
      }
    );

    if (!subtasksRes.ok) {
      console.error(`[HierarchyProxy] GET subtasks failed: status=${subtasksRes.status}`);
      return NextResponse.json(
        { error: "Failed to fetch subtasks" },
        { status: subtasksRes.status }
      );
    }

    const subtasksRaw = await subtasksRes.json();
    // Backend may return { data: [...] } or a raw array
    const subtasks = Array.isArray(subtasksRaw)
      ? subtasksRaw
      : Array.isArray(subtasksRaw?.data)
        ? subtasksRaw.data
        : subtasksRaw;
    return NextResponse.json(subtasks, { status: 200 });
  } catch (err) {
    console.error("[HierarchyProxy] GET group subtasks error:", err);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }
}

/**
 * POST /api/tasks/hierarchy/group/:groupId/subtasks
 * Convenience route: creates a subtask under the first group task of the group
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { groupId: string } }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Step 1: Get group tasks for this group
    const groupTasksRes = await fetchWithTimeout(
      `${TASK_API}/tasks/groups?groupId=${params.groupId}`,
      {
        method: "GET",
        headers: { "x-user-id": userId },
      }
    );

    if (!groupTasksRes.ok) {
      console.error(`[HierarchyProxy] POST - GET group tasks failed: status=${groupTasksRes.status}`);
      return NextResponse.json(
        { error: "Failed to fetch group tasks" },
        { status: groupTasksRes.status }
      );
    }

    const groupTasksRaw = await groupTasksRes.json();
    let groupTaskId: string;

    // Backend may return { data: [...], meta: {...} } or a raw array
    const groupTasks = Array.isArray(groupTasksRaw)
      ? groupTasksRaw
      : Array.isArray(groupTasksRaw?.data)
        ? groupTasksRaw.data
        : null;

    if (!groupTasks) {
      console.error("[HierarchyProxy] POST - group tasks returned unexpected format:", JSON.stringify(groupTasksRaw).slice(0, 200));
      return NextResponse.json(
        { error: "Unexpected response from task service" },
        { status: 502 }
      );
    }

    if (groupTasks.length === 0) {
      // Auto-create a group task for this group
      const createRes = await fetchWithTimeout(
        `${TASK_API}/tasks/groups`,
        {
          method: "POST",
          headers: {
            "x-user-id": userId,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            groupId: params.groupId,
            title: "Dự án mặc định",
            description: "Group task tự động tạo",
          }),
        }
      );

      if (!createRes.ok) {
        console.error(`[HierarchyProxy] POST - create group task failed: status=${createRes.status}`);
        return NextResponse.json(
          { error: "Failed to create group task" },
          { status: createRes.status }
        );
      }

      const createdGroupTask = await createRes.json();
      if (!createdGroupTask || !createdGroupTask.id) {
        console.error("[HierarchyProxy] POST - created group task has no id:", JSON.stringify(createdGroupTask).slice(0, 200));
        return NextResponse.json(
          { error: "Failed to create group task: invalid response" },
          { status: 502 }
        );
      }
      groupTaskId = createdGroupTask.id;
    } else {
      if (!groupTasks[0].id) {
        console.error("[HierarchyProxy] POST - first group task has no id:", JSON.stringify(groupTasks[0]).slice(0, 200));
        return NextResponse.json(
          { error: "Invalid group task data" },
          { status: 502 }
        );
      }
      groupTaskId = groupTasks[0].id;
    }

    // Step 2: Create subtask under the group task
    const body = await request.json();
    const subtaskRes = await fetchWithTimeout(
      `${TASK_API}/tasks/hierarchy/subtasks`,
      {
        method: "POST",
        headers: {
          "x-user-id": userId,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...body,
          groupTaskId: groupTaskId,
        }),
      }
    );

    const data = await subtaskRes.json();
    return NextResponse.json(data, { status: subtaskRes.status });
  } catch (err) {
    console.error("[HierarchyProxy] POST group subtasks error:", err);
    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 502 }
    );
  }
}