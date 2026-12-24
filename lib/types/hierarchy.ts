/**
 * 3-Tier Task Hierarchy Types
 * Level 1: Group Task (project/goal)
 * Level 2: Subtask (phase/milestone)
 * Level 3: Individual Task (specific work assigned to staff)
 */

export type TaskType = 'personal' | 'group' | 'subtask' | 'individual';
export type ExecutionStatus = 'todo' | 'processing' | 'done';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ProposalStatus = 'pending' | 'approved' | 'rejected';
export type ProposalType = 'new_subtask' | 'new_individual' | 'modify_task' | 'general';

/**
 * Base task fields shared across all task types
 */
interface BaseTaskFields {
  id: string;
  title: string;
  description?: string;
  context: 'personal' | 'group';
  ownerId: string;
  groupId?: string;
  executionStatus: ExecutionStatus;
  requiresEvidence: boolean;
  evidenceUrl?: string;
  orderIndex?: number;
  startDate?: string | null;
  dueDate?: string | null;
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  deletedBy?: string | null;
}

/**
 * Level 1: Group Task (project/goal)
 * - No parent, no assignment
 * - Owner creates it for the group
 */
export interface GroupTask extends BaseTaskFields {
  taskType: 'group';
  parentTaskId?: undefined;
  assignedTo?: undefined;
  approvalStatus?: undefined;
  // Relations
  subtasks?: Subtask[];
  members?: ProjectMember[];
}

/**
 * Level 2: Subtask (phase/milestone)
 * - Child of group task
 * - Not assigned to anyone (contains individual tasks)
 * - Status auto-calculated from individual tasks
 */
export interface Subtask extends BaseTaskFields {
  taskType: 'subtask';
  parentTaskId: string; // group task id
  assignedTo?: undefined;
  approvalStatus?: undefined;
  // Relations
  parentTask?: GroupTask;
  individualTasks?: IndividualTask[];
}

/**
 * Level 3: Individual Task (specific work)
 * - Child of subtask
 * - Assigned to specific staff
 * - Requires approval from owner
 * - May require evidence
 */
export interface IndividualTask extends BaseTaskFields {
  taskType: 'individual';
  parentTaskId: string; // subtask id
  assignedTo: string;
  approvalStatus?: ApprovalStatus;
  approvalFeedback?: string;
  approvalReviewedBy?: string;
  approvalReviewedAt?: string;
  // Relations
  parentTask?: Subtask;
}

/**
 * Full hierarchy tree structure
 */
export interface GroupTaskTree extends GroupTask {
  subtasks: SubtaskWithIndividualTasks[];
}

export interface SubtaskWithIndividualTasks extends Subtask {
  individualTasks: IndividualTask[];
}

/**
 * Subtask Member
 */
export interface SubtaskMember {
  id: string;
  subtaskId: string;
  userId: string;
  addedBy: string;
  createdAt: string;
  user?: {
    id: string;
    username: string;
  };
}

/**
 * Project Member
 */
export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  addedBy: string;
  createdAt: string;
  user?: {
    id: string;
    username: string;
  };
}

// ALIAS TYPES for newer "Project -> SharedTask -> IndividualTask" workflow
export type Project = GroupTask;
export type SharedTask = Subtask;

/**
 * DTOs for creating tasks
 */
export interface CreateProjectDto {
  groupId: string;
  title: string;
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface CreateSharedTaskDto {
  projectId: string;
  title: string;
  description?: string;
  requiresEvidence?: boolean;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface CreateSubtaskDto {
  groupTaskId: string;
  title: string;
  description?: string;
  requiresEvidence?: boolean;
  orderIndex?: number;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface CreateIndividualTaskDto {
  subtaskId: string;
  title: string;
  description?: string;
  assignedTo: string;
  requiresEvidence?: boolean;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface UploadEvidenceDto {
  taskId: string;
  evidenceUrl: string;
  notes?: string;
}

/**
 * Statistics for subtasks and individual tasks
 */
export interface SubtaskStats {
  total: number;
  todo: number;
  processing: number;
  done: number;
  pendingApproval: number;
  approved: number;
  rejected: number;
}

/**
 * Task Proposal types (Phase 4)
 */
export interface TaskProposal {
  id: string;
  groupId: string;
  proposedBy: string;
  title: string;
  description?: string;
  proposalType: ProposalType;
  status: ProposalStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  feedback?: string;
  resultTaskId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProposalDto {
  groupId: string;
  title: string;
  description?: string;
  proposalType: ProposalType;
}

export interface ReviewProposalDto {
  action: 'approved' | 'rejected';
  feedback?: string;
}
