/**
 * Task Service - Client API for task management
 * Communicates with tms-gateway and tms-task microservice
 */

export interface Task {
  id: string;
  title: string;
  description: string;
  executionStatus: "Todo" | "Processing" | "Done";
  reviewStatus?: "None" | "Pending" | "Approved" | "Rejected";
  taskType: "INDIVIDUAL" | "PARENT" | "SUB_TASK";
  assigneeId: string;
  assigneeName?: string;
  createdAt: string;
  updatedAt: string;
  dueDate?: string;
  priority?: "Low" | "Medium" | "High";
}

export interface TaskListResponse {
  data: Task[];
  total: number;
  page: number;
  limit: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

/**
 * Fetch personal tasks (INDIVIDUAL type only)
 */
export async function fetchPersonalTasks(
  page: number = 1,
  limit: number = 50
): Promise<TaskListResponse> {
  try {
    const response = await fetch(
      `${API_URL}/tasks?taskType=INDIVIDUAL&page=${page}&limit=${limit}`,
      {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch tasks: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching personal tasks:", error);
    throw error;
  }
}

/**
 * Update task execution status
 */
export async function updateTaskStatus(
  taskId: string,
  status: "Todo" | "Processing" | "Done"
): Promise<Task> {
  try {
    const response = await fetch(`${API_URL}/tasks/${taskId}`, {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ executionStatus: status }),
    });

    if (!response.ok) {
      throw new Error(`Failed to update task: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error updating task status:", error);
    throw error;
  }
}

/**
 * Create a new personal task
 */
export async function createTask(
  title: string,
  description: string,
  dueDate?: string,
  priority?: "Low" | "Medium" | "High"
): Promise<Task> {
  try {
    const response = await fetch(`${API_URL}/tasks`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        description,
        taskType: "INDIVIDUAL",
        executionStatus: "Todo",
        dueDate,
        priority,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create task: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error creating task:", error);
    throw error;
  }
}

/**
 * Delete a task
 */
export async function deleteTask(taskId: string): Promise<void> {
  try {
    const response = await fetch(`${API_URL}/tasks/${taskId}`, {
      method: "DELETE",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to delete task: ${response.status}`);
    }
  } catch (error) {
    console.error("Error deleting task:", error);
    throw error;
  }
}
