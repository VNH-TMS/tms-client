/**
 * Task Service - Client API for personal task management
 * Communicates with tms-task microservice via API Gateway
 */

export interface Task {
  id: string;
  title: string;
  description: string | null;
  context: "personal" | "group";
  taskType: "individual" | "parent" | "sub_task";
  executionStatus: "todo" | "processing" | "done";
  approvalStatus: string | null;
  ownerId: string;
  groupId: string | null;
  parentTaskId: string | null;
  assignedTo: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListResponse {
  data: Task[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateTaskDto {
  title: string;
  description?: string;
}

// API base URL:
// - Local dev: http://localhost:3010 (trực tiếp tới tms-task)
// - Production: https://api.clound.io.vn/api (qua gateway, rewrite /api/tasks → /tasks)
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3010";

/**
 * Lấy user ID từ JWT cookie hoặc dùng mock ID cho dev
 */
function getUserId(): string {
  if (typeof document === "undefined") return "";

  const cookies = document.cookie.split("; ");
  const idTokenCookie = cookies.find((c) => c.startsWith("tms_id_token="));

  if (idTokenCookie) {
    try {
      const token = idTokenCookie.split("=")[1];
      const parts = token?.split(".");
      if (parts && parts[1]) {
        const payload = JSON.parse(atob(parts[1]));
        return payload.sub || payload.user_id || "";
      }
    } catch (error) {
      console.error("Failed to parse token for user ID:", error);
    }
  }

  // Fallback mock ID cho development
  return "550e8400-e29b-41d4-a716-446655440000";
}

/**
 * Headers chung cho mọi request
 */
function getHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "x-user-id": getUserId(),
  };
}

/**
 * Lấy danh sách personal tasks
 */
export async function fetchPersonalTasks(
  page: number = 1,
  limit: number = 50,
  status?: "todo" | "processing" | "done",
  sortBy: string = "createdAt",
  sortOrder: string = "desc"
): Promise<TaskListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sortBy,
    sortOrder,
  });

  if (status) {
    params.set("status", status);
  }

  const response = await fetch(`${API_BASE}/tasks/personal?${params}`, {
    method: "GET",
    headers: getHeaders(),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to fetch tasks (${response.status}): ${errorBody}`);
  }

  return await response.json();
}

/**
 * Lấy chi tiết 1 task
 */
export async function fetchTaskById(taskId: string): Promise<Task> {
  const response = await fetch(`${API_BASE}/tasks/personal/${taskId}`, {
    method: "GET",
    headers: getHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch task (${response.status})`);
  }

  return await response.json();
}

/**
 * Tạo task mới
 */
export async function createTask(data: CreateTaskDto): Promise<Task> {
  const response = await fetch(`${API_BASE}/tasks/personal`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to create task (${response.status}): ${errorBody}`);
  }

  return await response.json();
}

/**
 * Cập nhật task (title, description)
 */
export async function updateTask(
  taskId: string,
  data: Partial<CreateTaskDto>
): Promise<Task> {
  const response = await fetch(`${API_BASE}/tasks/personal/${taskId}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to update task (${response.status})`);
  }

  return await response.json();
}

/**
 * Cập nhật trạng thái task (state machine)
 * Valid transitions: todo→processing, processing→done, done→processing, processing→todo
 */
export async function updateTaskStatus(
  taskId: string,
  executionStatus: "todo" | "processing" | "done"
): Promise<Task> {
  const response = await fetch(`${API_BASE}/tasks/personal/${taskId}/status`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ executionStatus }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to update status (${response.status}): ${errorBody}`);
  }

  return await response.json();
}

/**
 * Xóa task
 */
export async function deleteTask(taskId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/tasks/personal/${taskId}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Failed to delete task (${response.status})`);
  }
}
