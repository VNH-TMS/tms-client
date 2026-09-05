/**
 * Task Notification Types
 */

export type TriggerType =
  | 'task_assigned'
  | 'task_submitted'
  | 'task_approved'
  | 'task_rejected'
  | 'test_verification'
  | 'GROUP_INVITATION'
  | 'INVITATION_ACCEPTED'
  | 'INVITATION_REJECTED'
  | 'PROPOSAL_RECEIVED'
  | 'PROPOSAL_APPROVED'
  | 'PROPOSAL_REJECTED'
  | 'TASK_PROPOSAL_RECEIVED'
  | 'TASK_PROPOSAL_APPROVED'
  | 'TASK_PROPOSAL_REJECTED';

export interface TaskNotification {
  id: string;
  userId: string;
  triggerType: TriggerType;
  recipientScope: string;
  title: string | null;
  message: string | null;
  link: string | null;
  entityType: string | null;
  entityId: string | null;
  actorId: string | null;
  isRead: boolean;
  readAt: string | null;
  emailSent: boolean;
  inAppSent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationListResponse {
  data: TaskNotification[];
  total: number;
}

export interface UnreadCountResponse {
  count: number;
}
