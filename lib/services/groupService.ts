/**
 * Group Service — calls backend via Next.js API proxy
 * Client → /api/groups (Next.js route) → tms-group backend
 * Next.js route reads HttpOnly JWT cookie server-side to extract user ID
 */

export interface Group {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  ownerUsername?: string | null; // Add this line
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  myRole: "owner" | "staff";
  memberCount: number;
  members?: GroupMember[];
}

export interface GroupMember {
  id: string;
  userId: string;
  username?: string | null;
  role: "owner" | "staff";
  joinedAt: string;
}

export interface CreateGroupDto {
  name: string;
  description?: string;
}

export interface UpdateGroupDto {
  name?: string;
  description?: string;
}

/**
 * Wrapper around fetch with timeout + auto-redirect on auth failures
 */
async function authFetch(url: string, options?: RequestInit, username?: string): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  const headers = {
    ...options?.headers,
    ...(username ? { 'x-user-name': username } : {}),
  };

  try {
    const res = await fetch(url, { ...options, headers, signal: controller.signal });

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
 * Fetch all groups the current user belongs to (owned + joined)
 */
export async function fetchMyGroups(): Promise<Group[]> {
  const res = await authFetch("/api/groups", {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to fetch groups (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Create a new group
 */
export async function createGroup(dto: CreateGroupDto, username?: string): Promise<Group> {
  const res = await authFetch("/api/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  }, username);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to create group (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Get group details with members
 */
export async function getGroupDetails(groupId: string): Promise<Group> {
  const res = await authFetch(`/api/groups/${groupId}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to get group (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Update group name/description (owner only)
 */
export async function updateGroup(
  groupId: string,
  dto: UpdateGroupDto
): Promise<Group> {
  const res = await authFetch(`/api/groups/${groupId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to update group (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Soft-delete group (owner only)
 */
export async function deleteGroup(groupId: string): Promise<void> {
  const res = await authFetch(`/api/groups/${groupId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to delete group (${res.status}): ${JSON.stringify(body)}`
    );
  }
}

/**
 * Get members of a group
 */
export async function getGroupMembers(
  groupId: string
): Promise<GroupMember[]> {
  const res = await authFetch(`/api/groups/${groupId}/members`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to get members (${res.status}): ${JSON.stringify(body)}`
    );
  }

  return res.json();
}

/**
 * Add a member to a group (owner only)
 */
export async function addGroupMember(
  groupId: string,
  userId: string,
  username: string
): Promise<GroupMember> {
  const res = await authFetch(`/api/groups/${groupId}/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, username }),
  }, username);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.message || `Failed to add member (${res.status})`
    );
  }

  return res.json();
}

/**
 * Remove a member from a group (owner removes staff, or staff leaves)
 */
export async function removeGroupMember(
  groupId: string,
  userId: string
): Promise<void> {
  const res = await authFetch(`/api/groups/${groupId}/members/${userId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.message || `Failed to remove member (${res.status})`
    );
  }
}

/**
 * Join a group via invite link (self-join)
 */
export async function joinGroup(groupId: string, username: string): Promise<{ message: string; groupName: string }> {
  const res = await authFetch(`/api/groups/${groupId}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  }, username);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.message || `Failed to join group (${res.status})`
    );
  }

  return res.json();
}

/**
 * Search users by username/name from Keycloak
 */
export interface SearchUser {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  displayName: string;
}

export async function searchUsers(query: string): Promise<SearchUser[]> {
  if (!query || query.length < 1) return [];

  const res = await authFetch(`/api/users/search?q=${encodeURIComponent(query)}`);

  if (!res.ok) {
    return [];
  }

  return res.json();
}

/**
 * Look up users by their Keycloak UUIDs directly.
 * Returns a map of userId -> { id, username, displayName }
 */
export async function getUsersByIds(
  ids: string[]
): Promise<Record<string, { id: string; username: string; displayName: string }>> {
  if (!ids || ids.length === 0) return {};

  // Use the dedicated endpoint for fetching users by their IDs
  const res = await authFetch("/api/users/by-ids", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });

  if (!res.ok) {
    // On failure, return an empty map to avoid breaking the UI
    return {};
  }

  return res.json();
}

// ═══════════════════════════════════════════
// GROUP TASKS
// ═══════════════════════════════════════════

export interface GroupTask {
  id: string;
  title: string;
  description: string | null;
  context: string;
  taskType: string;
  ownerId: string;
  groupId: string;
  assignedTo: string | null;
  executionStatus: string;
  approvalStatus: string | null;
  approvalFeedback: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function createGroupTask(data: {
  title: string;
  description?: string;
  groupId: string;
  assignedTo?: string;
}): Promise<GroupTask> {
  const res = await authFetch("/api/tasks/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to create task (${res.status})`);
  }
  return res.json();
}

export async function getGroupTasks(groupId: string): Promise<{ data: GroupTask[]; meta: { total: number } }> {
  const res = await authFetch(`/api/tasks/groups?groupId=${groupId}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to fetch tasks (${res.status})`);
  }
  return res.json();
}

export async function updateGroupTask(taskId: string, data: { title?: string; description?: string }): Promise<GroupTask> {
  const res = await authFetch(`/api/tasks/groups/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to update task (${res.status})`);
  }
  return res.json();
}

export async function assignGroupTask(taskId: string, assignedTo: string): Promise<GroupTask> {
  const res = await authFetch(`/api/tasks/groups/${taskId}/assign`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ assignedTo }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to assign task (${res.status})`);
  }
  return res.json();
}

export async function updateGroupTaskStatus(taskId: string, executionStatus: string): Promise<GroupTask> {
  const res = await authFetch(`/api/tasks/groups/${taskId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ executionStatus }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to update status (${res.status})`);
  }
  return res.json();
}

export async function approveGroupTask(taskId: string, action: "approve" | "reject", feedback?: string): Promise<GroupTask> {
  const res = await authFetch(`/api/tasks/groups/${taskId}/approve`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, feedback }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to ${action} task (${res.status})`);
  }
  return res.json();
}

export async function deleteGroupTask(taskId: string): Promise<void> {
  const res = await authFetch(`/api/tasks/groups/${taskId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to delete task (${res.status})`);
  }
}
