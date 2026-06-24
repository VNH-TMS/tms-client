/**
 * Task Service — gọi qua Next.js API proxy
 * Client → /api/tasks/personal (Next.js route) → tms-task backend
 * Next.js route đọc HttpOnly JWT cookie server-side để lấy user ID
 */

export interface Task {
  id: string;
  title: string;
  description?: string;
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
}

/**
 * Wrapper around fetch that auto-redirects on auth failures (401, 403, 530)
 * Forces redirect to login page when token is expired/invalid
 */
async function authFetch(url: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(url, options);

  // Detect auth failures: 401 Unauthorized, 403 Forbidden, 530 (gateway auth error)
  if (res.status === 401 || res.status === 403 || res.status === 530) {
    if (typeof window !== "undefined") {
      // Dispatch event for Dashboard listener
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      // Also force redirect as safety net
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
    }
  }

  return res;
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
