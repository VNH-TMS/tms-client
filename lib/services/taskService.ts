/**
 * Task Service — calls backend via Next.js API proxy
 * Client → /api/tasks/personal (Next.js route) → tms-task backend
 * Next.js route reads HttpOnly JWT cookie server-side to extract user ID
 */

export interface Task {
  id: string;
  title: string;
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
  context: string;
  executionStatus: "todo" | "processing" | "done";
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskResponse {
  data: Task[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateTaskDto {
  title: string;
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
}

/**
 * Wrapper around fetch with timeout + auto-redirect on auth failures
 */
async function authFetch(url: string, options?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { ...options, signal: controller.signal });

    if (res.status === 401 || res.status === 403 || res.status === 530) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
        setTimeout(() => {
          window.location.href = "/";
        }, 500);
      }
    }

    return res;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Kết nối tới server quá lâu, vui lòng thử lại");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetch personal tasks (paginated)
 */
export async function fetchPersonalTasks(
  page = 1,
  limit = 100,
  sortBy = "createdAt",
  sortOrder: "asc" | "desc" = "desc"
): Promise<TaskResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sortBy,
    sortOrder,
  });

  const res = await authFetch(`/api/tasks/personal?${params}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to fetch tasks (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Create a personal task
 */
export async function createTask(dto: CreateTaskDto): Promise<Task> {
  const res = await authFetch("/api/tasks/personal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to create task (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Update task status (state machine transition)
 */
export async function updateTaskStatus(
  taskId: string,
  executionStatus: "todo" | "processing" | "done"
): Promise<Task> {
  const res = await authFetch(`/api/tasks/personal/${taskId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ executionStatus }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to update status (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Update task details (title, description)
 */
export async function updateTask(
  taskId: string,
  data: Partial<CreateTaskDto>
): Promise<Task> {
  const res = await authFetch(`/api/tasks/personal/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to update task (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Delete a personal task
 */
export async function deleteTask(taskId: string): Promise<void> {
  const res = await authFetch(`/api/tasks/personal/${taskId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok && res.status !== 204) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to delete task (${res.status}): ${JSON.stringify(body)}`
    );
  }
}
