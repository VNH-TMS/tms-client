/**
 * Hierarchy Service - Handle 3-tier task operations
 * Level 1: Group Task → Level 2: Subtask → Level 3: Individual Task
 */

import {
  GroupTaskTree,
  Subtask,
  IndividualTask,
  CreateSubtaskDto,
  CreateIndividualTaskDto,
  UploadEvidenceDto,
  SubtaskWithIndividualTasks,
} from '../types/hierarchy';

const API_BASE = '/api/tasks/hierarchy';

/**
 * Create a subtask (Level 2) under a group task
 */
export async function createSubtask(dto: CreateSubtaskDto): Promise<Subtask> {
  const res = await fetch(`${API_BASE}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to create subtask');
  }

  return res.json();
}

/**
 * Create an individual task (Level 3) under a subtask
 */
export async function createIndividualTask(
  dto: CreateIndividualTaskDto
): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/individual-tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to create individual task');
  }

  return res.json();
}

/**
 * Get full 3-tier hierarchy tree for a group task
 */
export async function getGroupTaskTree(groupTaskId: string): Promise<GroupTaskTree> {
  const res = await fetch(`${API_BASE}/group-tasks/${groupTaskId}/tree`);

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to fetch task tree');
  }

  return res.json();
}

/**
 * Get all individual tasks for a subtask
 */
export async function getIndividualTasks(subtaskId: string): Promise<IndividualTask[]> {
  const res = await fetch(`${API_BASE}/subtasks/${subtaskId}/individual-tasks`);

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to fetch individual tasks');
  }

  return res.json();
}

/**
 * Upload evidence/proof for an individual task
 */
export async function uploadEvidence(dto: UploadEvidenceDto): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/evidence`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to upload evidence');
  }

  return res.json();
}

/**
 * Calculate statistics for a subtask based on its individual tasks
 */
export function calculateSubtaskStats(subtask: SubtaskWithIndividualTasks) {
  const tasks = subtask.individualTasks || [];
  
  return {
    total: tasks.length,
    todo: tasks.filter(t => t.executionStatus === 'todo').length,
    processing: tasks.filter(t => t.executionStatus === 'processing').length,
    done: tasks.filter(t => t.executionStatus === 'done').length,
    pendingApproval: tasks.filter(t => t.approvalStatus === 'pending').length,
    approved: tasks.filter(t => t.approvalStatus === 'approved').length,
    rejected: tasks.filter(t => t.approvalStatus === 'rejected').length,
  };
}

/**
 * Check if user can create subtask (must be group owner)
 */
export function canCreateSubtask(groupOwnerId: string, currentUserId: string | null): boolean {
  return currentUserId === groupOwnerId;
}

/**
 * Check if user can create individual task (must be group owner)
 */
export function canCreateIndividualTask(groupOwnerId: string, currentUserId: string | null): boolean {
  return currentUserId === groupOwnerId;
}

/**
 * Check if user can upload evidence (must be assigned staff)
 */
export function canUploadEvidence(task: IndividualTask, currentUserId: string | null): boolean {
  return currentUserId === task.assignedTo;
}

/**
 * Add staff to subtask
 */
export async function addStaffToSubtask(
  subtaskId: string,
  userId: string
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/subtasks/${subtaskId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to add staff to subtask');
  }

  return res.json();
}

/**
 * Remove staff from subtask
 */
export async function removeStaffFromSubtask(
  subtaskId: string,
  userId: string
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/subtasks/${subtaskId}/members/${userId}`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to remove staff from subtask');
  }

  return res.json();
}

/**
 * Get subtask members
 */
export async function getSubtaskMembers(
  subtaskId: string
): Promise<Array<{ userId: string; addedAt: string }>> {
  const res = await fetch(`${API_BASE}/subtasks/${subtaskId}/members`);

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to fetch subtask members');
  }

  return res.json();
}

/**
 * Submit individual task for approval
 */
export async function submitIndividualTask(taskId: string): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/individual-tasks/${taskId}/submit`, {
    method: 'POST',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to submit task for approval');
  }

  return res.json();
}

/**
 * Approve individual task
 */
export async function approveIndividualTask(taskId: string): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/individual-tasks/${taskId}/approve`, {
    method: 'POST',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to approve task');
  }

  return res.json();
}

/**
 * Reject individual task with feedback
 */
export async function rejectIndividualTask(
  taskId: string,
  feedback: string
): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/individual-tasks/${taskId}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feedback }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to reject task');
  }

  return res.json();
}

/**
 * Update individual task status (staff only, cannot set to done directly)
 */
export async function updateIndividualTaskStatus(
  taskId: string,
  status: 'todo' | 'processing'
): Promise<IndividualTask> {
  const res = await fetch(`${API_BASE}/individual-tasks/${taskId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to update task status');
  }

  return res.json();
}

/**
 * Check if user can approve/reject task (must be group owner)
 */
export function canApproveTask(groupOwnerId: string, currentUserId: string | null): boolean {
  return currentUserId === groupOwnerId;
}

/**
 * Check if user can submit task (must be assigned staff)
 */
export function canSubmitTask(task: IndividualTask, currentUserId: string | null): boolean {
  return currentUserId === task.assignedTo;
}
