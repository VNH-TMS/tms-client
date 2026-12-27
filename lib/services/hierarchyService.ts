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
  TaskProposal,
  CreateProposalDto,
  ReviewProposalDto,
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

// ============================================================
// Phase 4: Task Proposals
// ============================================================

const PROPOSALS_BASE = '/api/tasks/proposals';

/**
 * Create a task proposal (staff submits idea to owner)
 */
export async function createProposal(dto: CreateProposalDto): Promise<TaskProposal> {
  const res = await fetch(PROPOSALS_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to create proposal');
  }

  return res.json();
}

/**
 * Get proposals for a group
 */
export async function getGroupProposals(
  groupId: string,
  status?: string
): Promise<TaskProposal[]> {
  let url = `${PROPOSALS_BASE}/group/${groupId}`;
  if (status) url += `?status=${status}`;

  const res = await fetch(url);

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to fetch proposals');
  }

  return res.json();
}

/**
 * Review (approve/reject) a proposal
 */
export async function reviewProposal(
  proposalId: string,
  dto: ReviewProposalDto
): Promise<TaskProposal> {
  const res = await fetch(`${PROPOSALS_BASE}/${proposalId}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to review proposal');
  }

  return res.json();
}

// ============================================================
// Phase 5: Soft Delete, Restore, Cascade Complete
// ============================================================

/**
 * Soft delete a task (and its children via cascade)
 */
export async function softDeleteTask(taskId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/${taskId}/soft-delete`, {
    method: 'DELETE',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to delete task');
  }

  return res.json();
}

/**
 * Restore a soft-deleted task
 */
export async function restoreTask(taskId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/${taskId}/restore`, {
    method: 'PATCH',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to restore task');
  }

  return res.json();
}

/**
 * Cascade complete a task and all children
 */
export async function cascadeCompleteTask(taskId: string): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/${taskId}/cascade-complete`, {
    method: 'POST',
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to cascade complete task');
  }

  return res.json();
}

// ============================================================
// BULK IMPORT — Excel import for group tasks
// ============================================================

const IMPORT_BASE = '/api/tasks/groups/import';

/** Enhanced preview task with hierarchical structure */
export interface ValidTaskPreview {
  row: number;
  projectName: string;
  groupId: string;
  groupName: string;
  taskChungTitle?: string;
  taskCaNhanTitle?: string;
  staffUsername?: string;
  startDate?: string;
  dueDate?: string;
  requiresEvidence: boolean;
  isMember: boolean;
  isNewProject: boolean;
}

/** Info about a new project that will be created during import */
export interface NewProjectInfo {
  projectName: string;
  firstRow: number;
}

/** Info about an existing project that will be reused */
export interface ExistingProjectInfo {
  projectId: string;
  projectTitle: string;
  groupId: string;
  groupName: string;
}

/** Result type from preview/import endpoints */
export interface BulkImportResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  pendingAssignmentCount?: number;
  errors: Array<{ row: number; field?: string; error?: string; message?: string }>;
  validTasks?: ValidTaskPreview[];
  staffNeedingInvitation?: Array<{ username: string; taskCount: number; userId?: string; displayName?: string }>;
  importBatchId?: string;
  // Auto-create project fields
  newProjects?: NewProjectInfo[];
  existingProjects?: ExistingProjectInfo[];
  newProjectsCreated?: number;
  emptyProjects?: string[];
}

/**
 * Download Excel template for bulk import
 */
export async function downloadImportTemplate(): Promise<Blob> {
  const res = await fetch(`${IMPORT_BASE}/template`);

  if (!res.ok) {
    throw new Error('Không thể tải file mẫu');
  }

  return res.blob();
}

/**
 * Preview import: upload Excel file, validate without creating tasks
 */
export async function previewImportGroupTasks(file: File, currentGroupId?: string): Promise<BulkImportResult> {
  const formData = new FormData();
  formData.append('file', file);

  const qs = currentGroupId ? `?currentGroupId=${encodeURIComponent(currentGroupId)}` : "";

  const res = await fetch(`${IMPORT_BASE}/preview${qs}`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Preview failed' }));
    throw new Error(error.message || error.error || 'Preview failed');
  }

  return res.json();
}

/**
 * Confirm import: upload Excel file and actually create tasks
 */
export async function importGroupTasks(
  file: File,
  currentGroupId?: string,
  allowCrossGroup: boolean = false,
): Promise<BulkImportResult> {
  const formData = new FormData();
  formData.append('file', file);

  const params = new URLSearchParams();
  if (currentGroupId) params.set('currentGroupId', currentGroupId);
  if (allowCrossGroup) params.set('allowCrossGroup', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(`${IMPORT_BASE}${qs}`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Import failed' }));
    throw new Error(error.message || error.error || 'Import failed');
  }

  return res.json();
}
