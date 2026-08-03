/**
 * Group Invitation Types
 */

export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export interface GroupInvitation {
  id: string;
  groupId: string;
  groupName: string;
  inviterId: string;
  inviterName: string;
  inviteeId: string;
  inviteeName: string;
  status: InvitationStatus;
  message?: string;
  expiresAt: string;
  respondedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SendInvitationRequest {
  groupId: string;
  inviteeId: string;
  inviteeName: string;
  message?: string;
}

export interface InvitationResponse {
  message: string;
  data: GroupInvitation | { invitation: GroupInvitation; member: any };
}

export interface InvitationsListResponse {
  data: GroupInvitation[];
  count: number;
}