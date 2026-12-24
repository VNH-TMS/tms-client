'use client';

import { useState, useEffect } from 'react';
import { useThemeLocale } from '../components/ThemeLocaleContext';

// Icons
const Icons = {
  Search: () => (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6" />
      <path d="m13 13 3 3" />
    </svg>
  ),
  Close: () => (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4 12 12M12 4 4 12" />
    </svg>
  ),
};

interface InviteLinkInfo {
  enabled: boolean;
  token?: string;
  updatedAt?: string;
}

interface PendingApproval {
  id: string;
  inviteeId: string;
  inviteeName: string;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;
}

interface SentInvitation {
  id: string;
  inviteeId: string;
  inviteeName: string;
  inviterId: string;
  inviterName: string;
  status: string;
  createdAt: string;
  respondedAt?: string;
}

interface GroupMemberItem {
  id: string;
  userId: string;
  username?: string;
  role?: string;
  joinedAt?: string;
}

interface InviteMemberModalProps {
  groupId: string;
  isOwner: boolean;
  onClose: () => void;
  theme: any;
  initialTab?: 'members' | 'username' | 'link' | 'sent' | 'approvals';
  currentUserId?: string;
  onMembersChanged?: () => void;
}

export default function InviteMemberModal({
  groupId,
  isOwner,
  onClose,
  theme: T,
  initialTab,
  currentUserId,
  onMembersChanged,
}: InviteMemberModalProps) {
  const { t } = useThemeLocale();
  const [activeTab, setActiveTab] = useState<'members' | 'username' | 'link' | 'sent' | 'approvals'>(
    initialTab || (isOwner ? 'username' : 'members'),
  );
  
  // Mobile detection
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);
  
  // Username search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [inviting, setInviting] = useState(false);

  // Invite link
  const [inviteLink, setInviteLink] = useState<InviteLinkInfo | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [togglingLink, setTogglingLink] = useState(false);

  // Sent invitations
  const [sentInvitations, setSentInvitations] = useState<SentInvitation[]>([]);
  const [loadingSent, setLoadingSent] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Pending approvals
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [loadingApprovals, setLoadingApprovals] = useState(false);
  const [processingApproval, setProcessingApproval] = useState<string | null>(null);

  // Active group members (view, transfer ownership & remove/kick)
  const [groupMembers, setGroupMembers] = useState<GroupMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [confirmRemoveUserId, setConfirmRemoveUserId] = useState<string | null>(null);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [confirmTransferUserId, setConfirmTransferUserId] = useState<string | null>(null);
  const [transferringUserId, setTransferringUserId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadGroupMembers = async () => {
    try {
      setLoadingMembers(true);
      const res = await fetch(`/api/groups/${groupId}/members`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.data || data.members || [];
        setGroupMembers(list);
      }
    } catch (err) {
      console.error('Failed to load group members:', err);
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    loadGroupMembers();
    if (isOwner) {
      loadSentInvitations();
      loadPendingApprovals();
    }
  }, [groupId, isOwner]);

  useEffect(() => {
    if (activeTab === 'members') {
      loadGroupMembers();
    }
  }, [activeTab]);

  const handleRemoveMember = async (member: GroupMemberItem) => {
    setRemovingUserId(member.userId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/members/${member.userId}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Không thể xóa thành viên khỏi nhóm');
      }
      setConfirmRemoveUserId(null);
      setGroupMembers((prev) => prev.filter((m) => m.userId !== member.userId));
      setSuccess(
        `Đã xóa ${member.username || 'thành viên'} khỏi nhóm. Các công việc chưa hoàn tất đã tự động thu hồi về cột "Chờ xử lý".`,
      );
      onMembersChanged?.();
      setTimeout(() => setSuccess(null), 4500);
    } catch (err: any) {
      setError(err.message || 'Không thể xóa thành viên');
    } finally {
      setRemovingUserId(null);
    }
  };

  const handleTransferOwnership = async (member: GroupMemberItem) => {
    setTransferringUserId(member.userId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/transfer-ownership`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newOwnerId: member.userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Không thể chuyển quyền Trưởng nhóm');
      }
      setConfirmTransferUserId(null);
      setSuccess(
        `Đã chuyển quyền Trưởng nhóm cho ${member.username || 'thành viên'}. Đang cập nhật quyền hạn...`,
      );
      onMembersChanged?.();
      setTimeout(() => {
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      }, 900);
    } catch (err: any) {
      setError(err.message || 'Không thể chuyển quyền Trưởng nhóm');
    } finally {
      setTransferringUserId(null);
    }
  };

  // Load invite link info
  useEffect(() => {
    if (activeTab === 'link' && isOwner) {
      loadInviteLinkInfo();
    }
  }, [activeTab, isOwner]);

  // Load sent invitations
  useEffect(() => {
    if (activeTab === 'sent') {
      loadSentInvitations();
    }
  }, [activeTab]);

  // Load pending approvals
  useEffect(() => {
    if (activeTab === 'approvals' && isOwner) {
      loadPendingApprovals();
    }
  }, [activeTab, isOwner]);

  const loadInviteLinkInfo = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/invite-link`);
      if (res.ok) {
        const data = await res.json();
        setInviteLink(data);
      }
    } catch (err) {
      console.error('Failed to load invite link info:', err);
    }
  };

  const isPendingInvitation = (status: string) =>
    status.toLowerCase() === 'pending' || status.toLowerCase() === 'pending_approval';

  const loadSentInvitations = async () => {
    try {
      setLoadingSent(true);
      const res = await fetch(`/api/groups/${groupId}/invitations`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Không thể tải danh sách lời mời đã gửi');
      }

      const data = await res.json();
      // Backend returns { data: [...], count: N }. Only pending invitations
      // belong in the "Đã gửi" view; processed invitations disappear automatically.
      const invitations = data.data || data || [];
      setSentInvitations(
        Array.isArray(invitations)
          ? invitations.filter((invitation) => isPendingInvitation(invitation.status))
          : [],
      );
    } catch (err) {
      console.error('Failed to load sent invitations:', err);
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách lời mời đã gửi');
    } finally {
      setLoadingSent(false);
    }
  };

  const loadPendingApprovals = async () => {
    try {
      setLoadingApprovals(true);
      const res = await fetch(`/api/groups/${groupId}/pending-approvals`);
      if (res.ok) {
        const data = await res.json();
        setPendingApprovals(data);
      }
    } catch (err) {
      console.error('Failed to load pending approvals:', err);
    } finally {
      setLoadingApprovals(false);
    }
  };

  const searchUsers = async (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setSearching(false);
    }
  };

  const handleInviteUser = async (user: any) => {
    setInviting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/groups/${groupId}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteeId: user.id,
          inviteeName: user.displayName || user.username,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to invite user');
      }

      setSuccess(`Đã gửi lời mời đến ${user.displayName || user.username}!`);
      setSearchQuery('');
      setSearchResults([]);
      // Refresh sent invitations count
      loadSentInvitations();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setInviting(false);
    }
  };

  const handleCancelInvitation = async (invitationId: string) => {
    setCancellingId(invitationId);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/groups/${groupId}/invitations/${invitationId}/cancel`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Không thể huỷ lời mời');
      }

      setSuccess('Đã huỷ lời mời');
      // Remove from list
      setSentInvitations(prev => prev.filter(inv => inv.id !== invitationId));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const handleToggleInviteLink = async () => {
    setTogglingLink(true);
    setError(null);
    setSuccess(null);

    try {
      const endpoint = inviteLink?.enabled ? 'disable' : 'enable';
      const res = await fetch(`/api/groups/${groupId}/invite-link/${endpoint}`, {
        method: 'POST',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `Failed to ${endpoint} invite link`);
      }

      const data = await res.json();
      setInviteLink(data);
      setSuccess(inviteLink?.enabled ? 'Đã tắt link mời' : 'Đã bật link mời!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setTogglingLink(false);
    }
  };

  const handleCopyLink = () => {
    if (!inviteLink?.token) return;
    
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${baseUrl}/dashboard/groups/${groupId}/join?token=${inviteLink.token}`;
    
    navigator.clipboard.writeText(link).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const handleApproval = async (invitationId: string, action: 'approve' | 'reject') => {
    setProcessingApproval(invitationId);
    setError(null);
    setSuccess(null);

    try {
      const endpoint = action === 'approve' ? 'approve' : 'reject-by-leader';
      const res = await fetch(`/api/invitations/${invitationId}/${endpoint}`, {
        method: 'POST',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `Failed to ${action} invitation`);
      }

      setSuccess(action === 'approve' ? 'Đã chấp nhận thành viên vào nhóm!' : 'Đã từ chối yêu cầu');
      loadPendingApprovals();
      if (action === 'approve') {
        loadGroupMembers();
        onMembersChanged?.();
      }
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setProcessingApproval(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
        return { label: 'Chờ phản hồi', bg: '#FEF3C7', color: '#92400E' };
      case 'accepted':
      case 'approved':
        return { label: 'Đã chấp nhận', bg: '#D1FAE5', color: '#065F46' };
      case 'rejected':
      case 'rejected_by_leader':
        return { label: 'Đã từ chối', bg: '#FEE2E2', color: '#991B1B' };
      case 'cancelled':
        return { label: 'Đã huỷ', bg: '#F1F5F9', color: '#64748B' };
      case 'expired':
        return { label: 'Hết hạn', bg: '#F1F5F9', color: '#64748B' };
      case 'pending_approval':
        return { label: 'Chờ duyệt', bg: '#F0FDFA', color: '#0F766E' };
      default:
        return { label: status, bg: '#F1F5F9', color: '#64748B' };
    }
  };

  const pendingSentCount = sentInvitations.length;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: T.surface,
          border: `1px solid ${T.border}`,
          borderRadius: T.radiusLg,
          padding: isMobile ? 16 : 24,
          boxShadow: T.shadowLg,
          width: '92%',
          maxWidth: 560,
          maxHeight: '85vh',
          overflow: 'auto',
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: isMobile ? 18 : 16, fontWeight: 700, color: T.text }}>
            {isOwner ? t('Thành viên & Lời mời', 'Members & Invitations') : t('Thành viên nhóm', 'Group Members')}
          </h3>
          <button
            onClick={onClose}
            style={{ 
              padding: 8, 
              minWidth: isMobile ? 44 : 32, 
              minHeight: isMobile ? 44 : 32, 
              background: 'none', 
              border: 'none', 
              color: T.textMuted, 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icons.Close />
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div style={{ padding: 12, background: '#FEE2E2', color: '#991B1B', borderRadius: T.radiusSm, marginBottom: 16, fontSize: 13 }}>
            ⚠️ {error}
          </div>
        )}
        {success && (
          <div style={{ padding: 12, background: '#D1FAE5', color: '#065F46', borderRadius: T.radiusSm, marginBottom: 16, fontSize: 13 }}>
            ✅ {success}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: `2px solid ${T.border}`, overflowX: 'auto' }}>
          <button
            onClick={() => setActiveTab('members')}
            style={{
              padding: isMobile ? '10px 14px' : '8px 13px',
              minHeight: isMobile ? 44 : 'auto',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'members' ? `2px solid ${T.primary}` : 'none',
              color: activeTab === 'members' ? T.primary : T.textSecondary,
              fontWeight: activeTab === 'members' ? 600 : 500,
              cursor: 'pointer',
              marginBottom: -2,
              fontSize: isMobile ? 15 : 13,
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {t('Thành viên', 'Members')}
            <span style={{
              background: activeTab === 'members' ? T.primaryLight : 'var(--tms-surface-muted)',
              color: activeTab === 'members' ? T.primaryDark : 'var(--tms-text-secondary)',
              border: `1px solid ${activeTab === 'members' ? 'var(--tms-primary-border)' : T.border}`,
              fontSize: 10.5,
              fontWeight: 700,
              padding: '1px 6px',
              borderRadius: 999,
            }}>
              {groupMembers.length}
            </span>
          </button>
          {isOwner && (
          <button
            onClick={() => setActiveTab('username')}
            style={{
              padding: isMobile ? '10px 16px' : '8px 14px',
              minHeight: isMobile ? 44 : 'auto',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'username' ? `2px solid ${T.primary}` : 'none',
              color: activeTab === 'username' ? T.primary : T.textSecondary,
              fontWeight: activeTab === 'username' ? 600 : 400,
              cursor: 'pointer',
              marginBottom: -2,
              fontSize: isMobile ? 15 : 13,
              whiteSpace: 'nowrap',
            }}
          >
            {t('Tìm username', 'Invite User')}
          </button>
          )}
          {isOwner && (
          <button
            onClick={() => setActiveTab('link')}
            style={{
              padding: isMobile ? '10px 16px' : '8px 14px',
              minHeight: isMobile ? 44 : 'auto',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'link' ? `2px solid ${T.primary}` : 'none',
              color: activeTab === 'link' ? T.primary : T.textSecondary,
              fontWeight: activeTab === 'link' ? 600 : 400,
              cursor: 'pointer',
              marginBottom: -2,
              fontSize: isMobile ? 15 : 13,
              whiteSpace: 'nowrap',
            }}
          >
            {t('Link mời', 'Invite Link')}
          </button>
          )}
          {isOwner && (
          <button
            onClick={() => setActiveTab('sent')}
            style={{
              padding: isMobile ? '10px 16px' : '8px 14px',
              minHeight: isMobile ? 44 : 'auto',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'sent' ? `2px solid ${T.primary}` : 'none',
              color: activeTab === 'sent' ? T.primary : T.textSecondary,
              fontWeight: activeTab === 'sent' ? 600 : 400,
              cursor: 'pointer',
              marginBottom: -2,
              fontSize: isMobile ? 15 : 13,
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {t('Đã gửi', 'Sent')}
            {pendingSentCount > 0 && (
              <span style={{
                background: '#F59E0B',
                color: '#fff',
                fontSize: 10,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 10,
                minWidth: 16,
                textAlign: 'center',
              }}>
                {pendingSentCount}
              </span>
            )}
          </button>
          )}
          {isOwner && (
            <button
              onClick={() => setActiveTab('approvals')}
              style={{
                padding: isMobile ? '10px 16px' : '8px 14px',
                minHeight: isMobile ? 44 : 'auto',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'approvals' ? `2px solid ${T.primary}` : 'none',
                color: activeTab === 'approvals' ? T.primary : T.textSecondary,
                fontWeight: activeTab === 'approvals' ? 600 : 400,
                cursor: 'pointer',
                marginBottom: -2,
                fontSize: isMobile ? 16 : 13,
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              ⏳ Chờ duyệt
              {pendingApprovals.length > 0 && (
                <span style={{
                  background: '#0D9488',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: 10,
                  minWidth: 16,
                  textAlign: 'center',
                }}>
                  {pendingApprovals.length}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Members Tab */}
        {activeTab === 'members' && (
          <div>
            {loadingMembers ? (
              <div style={{ textAlign: 'center', padding: 24, color: T.textSecondary, fontSize: 13 }}>
                Đang tải danh sách thành viên...
              </div>
            ) : groupMembers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: T.textSecondary, fontSize: 13 }}>
                Chưa có thành viên nào trong nhóm
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}>
                {groupMembers.map((member) => {
                  const isLeader = member.role === 'owner';
                  const isMe = Boolean(currentUserId && member.userId === currentUserId);
                  const isConfirming = confirmRemoveUserId === member.userId;
                  const isConfirmingTransfer = confirmTransferUserId === member.userId;
                  return (
                    <div
                      key={member.id || member.userId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: T.radiusSm,
                        border: `1px solid ${
                          isConfirming ? 'var(--tms-danger-border)' : isConfirmingTransfer ? 'var(--tms-primary-border)' : T.border
                        }`,
                        background: isConfirming
                          ? 'var(--tms-danger-soft)'
                          : isConfirmingTransfer
                            ? 'var(--tms-primary-soft)'
                            : 'var(--tms-surface-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            background: isLeader ? T.primary : '#475569',
                            color: '#FFFFFF',
                            fontWeight: 700,
                            fontSize: 13,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {(member.username || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: T.text, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{member.username || member.userId}</span>
                            {isMe && (
                              <span style={{ fontSize: 11, color: T.textMuted, fontWeight: 500 }}>({t('Bạn', 'You')})</span>
                            )}
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: isLeader ? T.primaryLight : 'var(--tms-surface-muted)',
                                color: isLeader ? T.primaryDark : 'var(--tms-text-secondary)',
                                border: `1px solid ${isLeader ? 'var(--tms-primary-border)' : T.border}`,
                              }}
                            >
                              {isLeader ? t('Trưởng nhóm', 'Leader') : t('Thành viên', 'Member')}
                            </span>
                          </div>
                          {isConfirming && (
                            <div style={{ fontSize: 11.5, color: '#991B1B', marginTop: 3 }}>
                              Công việc chưa xong của thành viên này sẽ chuyển về cột &ldquo;Chờ xử lý&rdquo; để bàn giao lại.
                            </div>
                          )}
                          {isConfirmingTransfer && (
                            <div style={{ fontSize: 11.5, color: '#0F766E', marginTop: 3 }}>
                              Bạn sẽ chuyển thành Thành viên thường và nhường toàn quyền Trưởng nhóm cho người này.
                            </div>
                          )}
                        </div>
                      </div>

                      {isOwner && !isLeader && !isMe && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          {isConfirmingTransfer ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmTransferUserId(null)}
                                disabled={transferringUserId === member.userId}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  border: '1px solid #CBD5E1',
                                  background: '#FFFFFF',
                                  color: '#475569',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                }}
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTransferOwnership(member)}
                                disabled={transferringUserId === member.userId}
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: 6,
                                  border: '1px solid #0D9488',
                                  background: '#0D9488',
                                  color: '#FFFFFF',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                  opacity: transferringUserId === member.userId ? 0.6 : 1,
                                }}
                              >
                                {transferringUserId === member.userId ? 'Đang chuyển...' : 'Xác nhận chuyển quyền'}
                              </button>
                            </>
                          ) : isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveUserId(null)}
                                disabled={removingUserId === member.userId}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  border: '1px solid #CBD5E1',
                                  background: '#FFFFFF',
                                  color: '#475569',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                }}
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(member)}
                                disabled={removingUserId === member.userId}
                                style={{
                                  padding: '6px 11px',
                                  borderRadius: 6,
                                  border: '1px solid #DC2626',
                                  background: '#DC2626',
                                  color: '#FFFFFF',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                  opacity: removingUserId === member.userId ? 0.6 : 1,
                                }}
                              >
                                {removingUserId === member.userId ? 'Đang xóa...' : 'Thu hồi việc & xóa'}
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmRemoveUserId(null);
                                  setConfirmTransferUserId(member.userId);
                                }}
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  border: '1px solid var(--tms-primary-border)',
                                  background: 'var(--tms-primary-soft)',
                                  color: 'var(--tms-primary-text)',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                }}
                              >
                                {t('Chuyển quyền', 'Transfer Role')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmTransferUserId(null);
                                  setConfirmRemoveUserId(member.userId);
                                }}
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  border: '1px solid var(--tms-danger-border)',
                                  background: 'var(--tms-surface)',
                                  color: 'var(--tms-danger-text)',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  minHeight: isMobile ? 38 : 30,
                                }}
                              >
                                {t('Xóa khỏi nhóm', 'Remove')}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Username Search Tab */}
        {activeTab === 'username' && (
          <div>
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  searchUsers(e.target.value);
                }}
                placeholder={t('Tìm kiếm theo tên...', 'Search by username or name...')}
                style={{
                  width: '100%',
                  padding: isMobile ? '12px 12px 12px 40px' : '8px 12px 8px 36px',
                  minHeight: isMobile ? 44 : 'auto',
                  borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`,
                  background: 'var(--tms-input-bg)',
                  color: T.text,
                  fontSize: isMobile ? 16 : 13,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: T.textMuted }}>
                <Icons.Search />
              </span>
            </div>

            {searching && <div style={{ textAlign: 'center', padding: 20, color: T.textSecondary }}>Đang tìm...</div>}

            {!searching && searchResults.length > 0 && (
              <div style={{ maxHeight: 300, overflow: 'auto' }}>
                {searchResults.map((user) => {
                  const alreadyInGroup = groupMembers.some((m) => m.userId === user.id);
                  const alreadyInvited = sentInvitations.some((inv) => inv.inviteeId === user.id);
                  const labelName = user.displayName || user.name || user.username;
                  return (
                    <div
                      key={user.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 12,
                        borderRadius: T.radiusSm,
                        border: `1px solid ${T.border}`,
                        marginBottom: 8,
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{labelName}</div>
                        <div style={{ fontSize: 12, color: T.textSecondary }}>
                          @{user.username}{user.email ? ` · ${user.email}` : ''}
                        </div>
                      </div>
                      {alreadyInGroup ? (
                        <span style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: 'var(--tms-surface-muted)',
                          color: T.textSecondary,
                          border: `1px solid ${T.border}`,
                          whiteSpace: 'nowrap',
                        }}>
                          {t('Đã trong nhóm', 'In group')}
                        </span>
                      ) : alreadyInvited ? (
                        <span style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: 'var(--tms-warning-soft)',
                          color: 'var(--tms-warning-text)',
                          border: '1px solid var(--tms-warning-border)',
                          whiteSpace: 'nowrap',
                        }}>
                          {t('Đã gửi lời mời', 'Invited')}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleInviteUser(user)}
                          disabled={inviting}
                          style={{
                            padding: isMobile ? '10px 16px' : '6px 14px',
                            minHeight: isMobile ? 44 : 'auto',
                            background: T.primary,
                            color: '#fff',
                            border: 'none',
                            borderRadius: T.radiusSm,
                            fontSize: isMobile ? 16 : 12.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                            opacity: inviting ? 0.6 : 1,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {t('Mời', 'Invite')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {!searching && searchQuery.trim().length >= 1 && searchResults.length === 0 && (
              <div style={{ textAlign: 'center', padding: 20, color: T.textSecondary }}>
                {t(`Không tìm thấy người dùng "${searchQuery.trim()}"`, `No users found matching "${searchQuery.trim()}"`)}
              </div>
            )}
          </div>
        )}

        {/* Invite Link Tab */}
        {activeTab === 'link' && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>Link mời tự động</div>
                  <div style={{ fontSize: 12, color: T.textSecondary, marginTop: 4 }}>
                    Staff có thể share link, Leader phê duyệt
                  </div>
                </div>
                <button
                  onClick={handleToggleInviteLink}
                  disabled={togglingLink}
                  style={{
                    padding: isMobile ? '10px 16px' : '8px 16px',
                    minHeight: isMobile ? 44 : 'auto',
                    background: inviteLink?.enabled ? '#EF4444' : T.primary,
                    color: '#fff',
                    border: 'none',
                    borderRadius: T.radiusSm,
                    fontSize: isMobile ? 16 : 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    opacity: togglingLink ? 0.6 : 1,
                  }}
                >
                  {togglingLink ? '...' : inviteLink?.enabled ? 'Tắt' : 'Bật'}
                </button>
              </div>

              {inviteLink?.enabled && inviteLink.token && (
                <div>
                  <div
                    style={{
                      padding: 12,
                      background: T.surfaceHover,
                      borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`,
                      marginBottom: 12,
                      fontSize: 12,
                      color: T.textSecondary,
                      wordBreak: 'break-all',
                    }}
                  >
                    {typeof window !== 'undefined' && `${window.location.origin}/dashboard/groups/${groupId}/join?token=${inviteLink.token}`}
                  </div>
                  <button
                    onClick={handleCopyLink}
                    style={{
                      width: '100%',
                      padding: isMobile ? '12px 16px' : '10px 16px',
                      minHeight: isMobile ? 44 : 'auto',
                      background: linkCopied ? '#10B981' : T.primary,
                      color: '#fff',
                      border: 'none',
                      borderRadius: T.radiusSm,
                      fontSize: isMobile ? 16 : 14,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {linkCopied ? '✅ Đã copy!' : '📋 Copy link'}
                  </button>
                </div>
              )}

              {!inviteLink?.enabled && (
                <div style={{ padding: 16, textAlign: 'center', color: T.textSecondary, fontSize: 13 }}>
                  Bật link mời để cho phép staff share link
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sent Invitations Tab */}
        {activeTab === 'sent' && (
          <div>
            {loadingSent ? (
              <div style={{ textAlign: 'center', padding: 20, color: T.textSecondary }}>Đang tải...</div>
            ) : sentInvitations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: T.textSecondary }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
                <div style={{ fontSize: 13 }}>Chưa có lời mời nào được gửi</div>
              </div>
            ) : (
              <div style={{ maxHeight: 400, overflow: 'auto' }}>
                {sentInvitations.map((invitation) => {
                  const badge = getStatusBadge(invitation.status);
                  const isPending = isPendingInvitation(invitation.status);
                  
                  return (
                    <div
                      key={invitation.id}
                      style={{
                        padding: 12,
                        borderRadius: T.radiusSm,
                        border: `1px solid ${T.border}`,
                        marginBottom: 8,
                        opacity: isPending ? 1 : 0.7,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <div style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              background: T.primary,
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 700,
                              flexShrink: 0,
                            }}>
                              {(invitation.inviteeName || '?').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>
                                {invitation.inviteeName}
                              </div>
                              <div style={{ fontSize: 11, color: T.textMuted }}>
                                {new Date(invitation.createdAt).toLocaleString('vi-VN')}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 600,
                            background: badge.bg,
                            color: badge.color,
                            whiteSpace: 'nowrap',
                          }}>
                            {badge.label}
                          </span>
                          {isPending && (
                            <button
                              onClick={() => handleCancelInvitation(invitation.id)}
                              disabled={cancellingId === invitation.id}
                              title="Huỷ lời mời"
                              style={{
                                padding: '4px 10px',
                                background: 'none',
                                border: `1px solid #EF4444`,
                                borderRadius: T.radiusSm,
                                fontSize: 11,
                                fontWeight: 600,
                                color: '#EF4444',
                                cursor: 'pointer',
                                opacity: cancellingId === invitation.id ? 0.5 : 1,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {cancellingId === invitation.id ? '...' : '✕ Huỷ'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pending Approvals Tab */}
        {activeTab === 'approvals' && (
          <div>
            {loadingApprovals ? (
              <div style={{ textAlign: 'center', padding: 20, color: T.textSecondary }}>Đang tải...</div>
            ) : pendingApprovals.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: T.textSecondary }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
                <div style={{ fontSize: 13 }}>Không có lời mời nào chờ duyệt</div>
              </div>
            ) : (
              <div style={{ maxHeight: 400, overflow: 'auto' }}>
                {pendingApprovals.map((approval) => (
                  <div
                    key={approval.id}
                    style={{
                      padding: 12,
                      borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`,
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{approval.inviteeName}</div>
                        <div style={{ fontSize: 12, color: T.textSecondary, marginTop: 2 }}>
                          Được mời bởi: {approval.invitedByName}
                        </div>
                        <div style={{ fontSize: 11, color: T.textMuted, marginTop: 2 }}>
                          {new Date(approval.createdAt).toLocaleString('vi-VN')}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        onClick={() => handleApproval(approval.id, 'approve')}
                        disabled={processingApproval === approval.id}
                        style={{
                          flex: 1,
                          padding: '8px 16px',
                          background: '#10B981',
                          color: '#fff',
                          border: 'none',
                          borderRadius: T.radiusSm,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                          opacity: processingApproval === approval.id ? 0.6 : 1,
                        }}
                      >
                        ✅ Chấp nhận
                      </button>
                      <button
                        onClick={() => handleApproval(approval.id, 'reject')}
                        disabled={processingApproval === approval.id}
                        style={{
                          flex: 1,
                          padding: '8px 16px',
                          background: '#EF4444',
                          color: '#fff',
                          border: 'none',
                          borderRadius: T.radiusSm,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                          opacity: processingApproval === approval.id ? 0.6 : 1,
                        }}
                      >
                        ❌ Từ chối
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}