/**
 * Group Service — gọi qua Next.js API proxy
 * Client → /api/groups (Next.js route) → tms-group backend
 * Next.js route đọc HttpOnly JWT cookie server-side để lấy user ID
 */

export interface Group {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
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
export async function createGroup(dto: CreateGroupDto): Promise<Group> {
  const res = await authFetch("/api/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });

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
  userId: string
): Promise<GroupMember> {
  const res = await authFetch(`/api/groups/${groupId}/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });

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
export async function joinGroup(groupId: string): Promise<{ message: string; groupName: string }> {
  const res = await authFetch(`/api/groups/${groupId}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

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
