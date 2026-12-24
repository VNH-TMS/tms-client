'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { GroupInvitation } from '@/lib/types/invitation';
import type { TaskNotification } from '@/lib/types/notification';
import {
  useNotificationSocket,
  type RealtimeNotification,
} from '@/lib/hooks/useNotificationSocket';

function localizeNotification(n: TaskNotification): { title: string; message: string } {
  let title = n.title || 'Thông báo công việc';
  let message = n.message || '';
  const titleMap: Record<string, string> = {
    'New Task Assigned': 'Bạn được giao công việc mới',
    'Task Submitted for Approval': 'Có công việc chờ phê duyệt',
    'Task Approved': 'Công việc đã được phê duyệt',
    'Task Rejected': 'Công việc cần chỉnh sửa lại',
    'Task Completed': 'Công việc đã hoàn tất',
    'Added to Subtask': 'Được thêm vào hạng mục công việc',
    'Task assignment thất bại': 'Giao công việc tự động thất bại',
    'Được giao task mới từ import': 'Bạn được giao công việc mới từ Import Excel',
  };
  const mappedTitle = titleMap[title];
  if (mappedTitle) title = mappedTitle;
  message = message
    .replace(/^You have been assigned a new task:\s*"(.+)"$/i, 'Bạn vừa được giao công việc: "$1"')
    .replace(/^Task\s*"(.+)"\s*has been submitted for your approval$/i, 'Công việc "$1" đã hoàn thành và đang chờ bạn phê duyệt')
    .replace(/^Your task\s*"(.+)"\s*has been approved$/i, 'Công việc "$1" của bạn đã được phê duyệt')
    .replace(/^Your task\s*"(.+)"\s*was rejected\.\s*Feedback:\s*(.+)$/i, 'Công việc "$1" bị từ chối. Phản hồi: $2')
    .replace(/^You have been added to subtask:\s*"(.+)"$/i, 'Bạn đã được thêm vào hạng mục: "$1"')
    .replace(/^Task\s*"(.+)"\s*has been marked as completed by the owner$/i, 'Công việc "$1" đã được trưởng nhóm đánh dấu hoàn thành');
  return { title, message };
}

const BellIcon = ({ hasNew, isOpen }: { hasNew: boolean; isOpen: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill={hasNew ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ 
      transition: 'all 0.2s ease',
      transform: isOpen ? 'rotate(15deg) scale(1.05)' : 'rotate(0) scale(1)',
    }}
  >
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export function NotificationBell({ fullPage = false }: { fullPage?: boolean }) {
  const router = useRouter();
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [taskNotifications, setTaskNotifications] = useState<TaskNotification[]>([]);
  const [unreadTaskCount, setUnreadTaskCount] = useState(0);
  const [isOpen, setIsOpen] = useState(fullPage);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'invitations' | 'tasks'>('invitations');
  const hasAutoSelectedTab = useRef(false);

  // Get auth info from cookie/session
  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (res.ok) {
          const me = await res.json();
          if (me?.id) setUserId(me.id);
        }
      })
      .catch((error) => console.error('Failed to fetch current user:', error));
    try {
      const cookies: Record<string, string> = {};
      document.cookie.split(';').forEach((c) => {
        const eqIdx = c.indexOf('=');
        if (eqIdx > 0) {
          const k = c.substring(0, eqIdx).trim();
          const v = c.substring(eqIdx + 1).trim();
          cookies[k] = v;
        }
      });
      if (cookies['user_id']) setUserId(cookies['user_id']);
      if (cookies['token']) setToken(cookies['token']);
    } catch {
      // Auth cookies not available - WebSocket won't connect
    }
  }, []);

  const fetchInvitations = async () => {
    try {
      const res = await fetch('/api/invitations');
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    }
  };

  const fetchTaskNotifications = async () => {
    try {
      const res = await fetch('/api/notifications/list');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data.data || []);
        setTaskNotifications(list);
      }
    } catch (error) {
      console.error('Failed to fetch task notifications:', error);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const res = await fetch('/api/notifications/unread-count');
      if (res.ok) {
        const data = await res.json();
        const cnt = typeof data === 'number' ? data : (data.count ?? 0);
        setUnreadTaskCount(cnt);
      }
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  };

  // Handle realtime notification via WebSocket
  const handleRealtimeNotification = useCallback(
    (notification: RealtimeNotification) => {
      // When we receive a realtime notification, refresh the appropriate list
      if (notification.type === 'GROUP_INVITATION') {
        // GROUP_INVITATION is for pending invitations (actionable items)
        fetchInvitations();
      } else {
        // All other notification types (task updates, invitation results, etc.)
        // Backend already filters by userId, so we fetch everything except GROUP_INVITATION
        fetchTaskNotifications();
        fetchUnreadCount();
      }
    },
    [],
  );

  // Connect to notification WebSocket
  const { isConnected } = useNotificationSocket({
    userId,
    token,
    onNotification: handleRealtimeNotification,
    enabled: !!userId,
  });

  useEffect(() => {
    fetchInvitations();
    fetchTaskNotifications();
    fetchUnreadCount();
    // If WebSocket is connected, poll less frequently (fallback every 30s)
    // If not connected, poll every 5s as before
    const pollInterval = isConnected ? 30000 : 5000;
    const interval = setInterval(() => {
      fetchInvitations();
      fetchTaskNotifications();
      fetchUnreadCount();
    }, pollInterval);
    return () => clearInterval(interval);
  }, [isConnected]);

  const pendingInvitationCount = invitations.filter((inv) => inv.status === 'pending').length;
  const totalBadgeCount = pendingInvitationCount + unreadTaskCount;

  useEffect(() => {
    if (!hasAutoSelectedTab.current && pendingInvitationCount === 0 && unreadTaskCount > 0) {
      setActiveTab('tasks');
      hasAutoSelectedTab.current = true;
    }
  }, [pendingInvitationCount, unreadTaskCount]);

  const handleAccept = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, { method: 'POST' });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const err = await res.json();
        alert(`Không thể chấp nhận lời mời: ${err.error || 'Lỗi không xác định'}`);
      }
    } catch {
      alert('Không thể chấp nhận lời mời');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invitations/${id}/reject`, { method: 'POST' });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const err = await res.json();
        alert(`Không thể từ chối lời mời: ${err.error || 'Lỗi không xác định'}`);
      }
    } catch {
      alert('Không thể từ chối lời mời');
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification: TaskNotification) => {
    if (!notification.isRead) void handleMarkTaskAsRead(notification.id);
    let targetUrl = notification.link || '';
    if (!targetUrl || targetUrl === '/dashboard') {
      if (notification.entityType === 'group' && notification.entityId) {
        targetUrl = `/dashboard/groups/${notification.entityId}`;
      } else if (notification.entityType === 'task' && notification.entityId) {
        try {
          const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${notification.entityId}`);
          if (res.ok) {
            const t = await res.json();
            if (t?.groupId) {
              const params = new URLSearchParams();
              if (t.projectId) params.set('projectId', t.projectId);
              if (t.parentTaskId) params.set('subtaskId', t.parentTaskId);
              params.set('taskId', t.id);
              targetUrl = `/dashboard/groups/${t.groupId}?${params.toString()}`;
            }
          } else {
            const stRes = await fetch(`/api/tasks/hierarchy/subtasks/${notification.entityId}`);
            if (stRes.ok) {
              const st = await stRes.json();
              if (st?.groupId) {
                const params = new URLSearchParams();
                if (st.parentTaskId) params.set('projectId', st.parentTaskId);
                params.set('subtaskId', st.id);
                targetUrl = `/dashboard/groups/${st.groupId}?${params.toString()}`;
              }
            }
          }
        } catch { /* fallback to existing link */ }
      }
    }
    if (targetUrl) {
      setIsOpen(false);
      if (typeof window !== 'undefined') {
        try {
          const parsed = new URL(targetUrl, window.location.origin);
          const isSamePath = parsed.pathname === window.location.pathname;
          const hasQuery = Array.from(parsed.searchParams.keys()).length > 0;
          if (isSamePath && !hasQuery && !window.location.search) {
            return;
          }
          if (isSamePath && hasQuery) {
            parsed.searchParams.set('_dl', String(Date.now()));
            router.replace(`${parsed.pathname}${parsed.search}`, { scroll: false });
            return;
          }
        } catch {
          // fallback to router.push below
        }
      }
      router.push(targetUrl);
    }
  };

  const handleMarkTaskAsRead = async (notificationId: string) => {
    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notificationId }),
      });
      if (res.ok) {
        fetchTaskNotifications();
        fetchUnreadCount();
      }
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const handleMarkAllTasksAsRead = async () => {
    try {
      const res = await fetch('/api/notifications/mark-all-read', {
        method: 'PATCH',
      });
      if (res.ok) {
        fetchTaskNotifications();
        fetchUnreadCount();
      }
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const formatDate = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    const h = Math.floor(diff / 3600000);
    const d = Math.floor(diff / 86400000);
    if (m < 1) return 'Vừa xong';
    if (m < 60) return `${m} phút trước`;
    if (h < 24) return `${h} giờ trước`;
    return `${d} ngày trước`;
  };

  const handleToggle = () => {
    // On mobile (≤768px), redirect to full-screen notifications page
    if (!fullPage && window.matchMedia("(max-width: 768px)").matches) {
      router.push("/notifications");
      return;
    }
    if (!isOpen && pendingInvitationCount === 0 && (unreadTaskCount > 0 || taskNotifications.length > 0)) {
      setActiveTab('tasks');
    }
    setIsOpen(!isOpen);
  };

  const getTaskNotificationIcon = (triggerType: string) => {
    switch (triggerType) {
      case 'task_assigned':
        return '📋';
      case 'task_submitted':
        return '✅';
      case 'task_approved':
        return '👍';
      case 'task_rejected':
        return '❌';
      case 'task_completed':
        return '🎉';
      case 'subtask_member_added':
        return '👥';
      case 'assignment_failed':
        return '⚠️';
      case 'INVITATION_ACCEPTED':
        return '✅';
      case 'INVITATION_REJECTED':
        return '❌';
      case 'PROPOSAL_RECEIVED':
        return '📩';
      case 'PROPOSAL_APPROVED':
        return '✅';
      case 'PROPOSAL_REJECTED':
        return '❌';
      case 'TASK_PROPOSAL_RECEIVED':
        return '📝';
      case 'TASK_PROPOSAL_APPROVED':
        return '✅';
      case 'TASK_PROPOSAL_REJECTED':
        return '❌';
      default:
        return '🔔';
    }
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div style={{ position: 'relative', flexShrink: 0, ...(fullPage ? { width: '100%', height: '100%' } : {}) }}>
      {/* ── Bell Button (icon only, no border) — Hidden in fullPage mode ── */}
      {!fullPage && (
      <button
        onClick={handleToggle}
        aria-label="Notifications"
        style={{
          position: 'relative',
          width: 38,
          height: 38,
          minWidth: 38,
          minHeight: 38,
          padding: 0,
          background: isOpen ? '#F0FDFA' : '#FFFFFF',
          border: `1px solid ${isOpen ? '#99F6E4' : '#E2E8F0'}`,
          borderRadius: 8,
          color: isOpen ? '#0F766E' : totalBadgeCount > 0 ? '#0D9488' : '#475569',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.15s ease',
        }}
        onMouseEnter={(e) => {
          if (!isOpen && !isMobile) {
            (e.currentTarget as HTMLButtonElement).style.color = '#0D9488';
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#99F6E4';
            (e.currentTarget as HTMLButtonElement).style.background = '#F0FDFA';
          }
        }}
        onMouseLeave={(e) => {
          if (!isOpen && !isMobile) {
            (e.currentTarget as HTMLButtonElement).style.color = totalBadgeCount > 0 ? '#0D9488' : '#475569';
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#E2E8F0';
            (e.currentTarget as HTMLButtonElement).style.background = '#FFFFFF';
          }
        }}
      >
        <BellIcon hasNew={totalBadgeCount > 0} isOpen={isOpen} />

        {/* Crisp SaaS unread count badge */}
        {totalBadgeCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -5,
              right: -5,
              minWidth: 18,
              height: 18,
              padding: '0 5px',
              background: '#EF4444',
              color: '#ffffff',
              fontSize: 10.5,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #ffffff',
              boxShadow: '0 1px 2px rgba(15,23,42,0.14)',
              lineHeight: 1,
              pointerEvents: 'none',
            }}
          >
            {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
          </span>
        )}
      </button>
      )}

      {/* ── Backdrop — only in dropdown mode (same as ChatPanel) ── */}
      {isOpen && !fullPage && (
        <div
          style={{ 
            position: 'fixed', 
            inset: 0, 
            zIndex: 40,
            background: 'rgba(0,0,0,0.1)',
            backdropFilter: 'blur(2px)',
          }}
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* ── Panel: Dropdown (desktop) or Full-Screen (fullPage) ── */}
      {isOpen && (
        <div
          style={{
            ...(fullPage ? {
              position: 'fixed',
              inset: 0,
              width: '100vw',
              height: '100vh',
              maxWidth: '100vw',
              borderRadius: 0,
              zIndex: 9999,
            } : {
              position: 'absolute',
              right: 0,
              top: 'calc(100% + 12px)',
              width: 380,
              maxWidth: '90vw',
              borderRadius: 16,
              zIndex: 50,
              animation: 'slideDown 0.2s ease-out',
            }),
            background: '#ffffff',
            boxShadow: fullPage ? 'none' : '0 16px 40px rgba(15,23,42,0.12), 0 4px 12px rgba(15,23,42,0.06)',
            border: fullPage ? 'none' : '1px solid #E2E8F0',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header with Tabs */}
          <div
            style={{
              padding: fullPage ? '14px 16px 0' : '14px 18px 0',
              background: '#0F172A',
              borderBottom: '1px solid #1E293B',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              {fullPage && (
                <button
                  onClick={() => router.back()}
                  style={{
                    background: 'rgba(255,255,255,0.2)',
                    border: 'none',
                    color: '#ffffff',
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                  aria-label="Quay lại"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M19 12H5M12 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <span style={{ fontSize: 18 }}>🔔</span>
              <span
                style={{
                  fontWeight: 700,
                  color: '#ffffff',
                  fontSize: 15,
                  letterSpacing: '-0.01em',
                }}
              >
                Thông báo
              </span>
              {totalBadgeCount > 0 && (
                <span
                  style={{
                    background: 'rgba(255,255,255,0.3)',
                    backdropFilter: 'blur(8px)',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.2)',
                  }}
                >
                  {totalBadgeCount}
                </span>
              )}
              <div style={{ flex: 1 }} />
              {!fullPage && (
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    color: '#f8fafc',
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'background 0.15s ease',
                  }}
                  aria-label="Đóng"
                  title="Đóng"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* Tab Navigation */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setActiveTab('invitations')}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: activeTab === 'invitations' ? '#ffffff' : 'rgba(255,255,255,0.12)',
                  color: activeTab === 'invitations' ? '#0F172A' : '#CBD5E1',
                  border: 'none',
                  borderRadius: '8px 8px 0 0',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                Lời mời
                {pendingInvitationCount > 0 && (
                  <span
                    style={{
                      background: activeTab === 'invitations' ? '#0D9488' : 'rgba(255,255,255,0.22)',
                      color: '#ffffff',
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 10,
                    }}
                  >
                    {pendingInvitationCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('tasks')}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: activeTab === 'tasks' ? '#ffffff' : 'rgba(255,255,255,0.12)',
                  color: activeTab === 'tasks' ? '#0F172A' : '#CBD5E1',
                  border: 'none',
                  borderRadius: '8px 8px 0 0',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                Công việc
                {unreadTaskCount > 0 && (
                  <span
                    style={{
                      background: activeTab === 'tasks' ? '#0D9488' : 'rgba(255,255,255,0.22)',
                      color: '#ffffff',
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 10,
                    }}
                  >
                    {unreadTaskCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* List with better scrollbar */}
          <div 
            className="notification-scroll"
            style={{ 
              ...(fullPage ? { flex: 1, overflowY: 'auto' } : { maxHeight: 420, overflowY: 'auto' }),
            }}
          >
            {/* Invitations Tab Content */}
            {activeTab === 'invitations' && (
              <>
                {invitations.length === 0 ? (
                  <div
                    style={{
                      padding: '48px 20px',
                      textAlign: 'center',
                      color: '#94A3B8',
                      fontSize: 14,
                    }}
                  >
                    <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.5 }}>🎉</div>
                    <p style={{ margin: 0, fontWeight: 600 }}>Chưa có lời mời nào</p>
                    <p style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 400 }}>
                      Lời mời tham gia nhóm sẽ xuất hiện tại đây
                    </p>
                  </div>
                ) : (
                  invitations.slice(0, 5).map((invitation, idx) => (
                <div
                  key={invitation.id}
                  style={{
                    padding: '16px 20px',
                    borderBottom:
                      idx < Math.min(invitations.length, 5) - 1
                        ? '1px solid #E2E8F0'
                        : 'none',
                    background:
                      invitation.status === 'pending' 
                        ? '#F0FDFA' 
                        : '#ffffff',
                    transition: 'background 0.15s',
                  }}
                >
                  {/* Top row */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: 4,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p
                        style={{
                          margin: 0,
                          fontWeight: 700,
                          fontSize: 14,
                          color: '#1E293B',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        👥 {invitation.groupName}
                      </p>
                      <p
                        style={{
                          margin: '4px 0 0',
                          fontSize: 12,
                          color: '#64748B',
                        }}
                      >
                        từ{' '}
                        <strong style={{ color: '#0F766E', fontWeight: 600 }}>
                          {invitation.inviterName}
                        </strong>
                      </p>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        color: '#94A3B8',
                        flexShrink: 0,
                        marginLeft: 8,
                        fontWeight: 500,
                      }}
                    >
                      {formatDate(invitation.createdAt)}
                    </span>
                  </div>

                  {/* Message */}
                  {invitation.message && (
                    <p
                      style={{
                        margin: '8px 0',
                        fontSize: 12,
                        color: '#475569',
                        background: 'rgba(13,148,136,0.08)',
                        borderLeft: '3px solid #0D9488',
                        padding: '8px 12px',
                        borderRadius: '0 8px 8px 0',
                        fontStyle: 'italic',
                        lineHeight: 1.5,
                      }}
                    >
                      &ldquo;{invitation.message}&rdquo;
                    </p>
                  )}

                  {/* Actions with better styling */}
                  {invitation.status === 'pending' ? (
                    <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                      <button
                        onClick={() => handleAccept(invitation.id)}
                        disabled={loading}
                        style={{
                          flex: 1,
                          padding: '8px 0',
                          minHeight: isMobile ? 44 : 36,
                          fontSize: isMobile ? 16 : 13,
                          fontWeight: 600,
                          background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 8,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          opacity: loading ? 0.6 : 1,
                          transition: 'all 0.15s',
                          boxShadow: '0 2px 4px rgba(16,185,129,0.2)',
                        }}
                        onMouseEnter={(e) => {
                          if (!loading && !isMobile) {
                            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)';
                            (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 8px rgba(16,185,129,0.3)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!loading && !isMobile) {
                            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
                            (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 2px 4px rgba(16,185,129,0.2)';
                          }
                        }}
                      >
                        ✓ Chấp nhận
                      </button>
                      <button
                        onClick={() => handleReject(invitation.id)}
                        disabled={loading}
                        style={{
                          flex: 1,
                          padding: '8px 0',
                          minHeight: isMobile ? 44 : 36,
                          fontSize: isMobile ? 16 : 13,
                          fontWeight: 600,
                          background: '#ffffff',
                          color: '#EF4444',
                          border: '1.5px solid #EF4444',
                          borderRadius: 8,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          opacity: loading ? 0.6 : 1,
                          transition: 'all 0.15s',
                        }}
                        onMouseEnter={(e) => {
                          if (!loading && !isMobile) {
                            (e.currentTarget as HTMLButtonElement).style.background = '#FEF2F2';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!loading && !isMobile) {
                            (e.currentTarget as HTMLButtonElement).style.background = '#ffffff';
                          }
                        }}
                      >
                        ✕ Từ chối
                      </button>
                    </div>
                  ) : (
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 8,
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '4px 10px',
                        borderRadius: 8,
                        background:
                          invitation.status === 'accepted'
                            ? 'rgba(16,185,129,0.15)'
                            : 'rgba(107,114,128,0.15)',
                        color:
                          invitation.status === 'accepted' ? '#059669' : '#6b7280',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}
                    >
                      {invitation.status === 'accepted' ? '✓ Đã chấp nhận' : 'Đã từ chối'}
                    </span>
                  )}
                </div>
              ))
            )}
          </>
        )}

            {/* Tasks Tab Content */}
            {activeTab === 'tasks' && (
              <>
                {unreadTaskCount > 0 && taskNotifications.length > 0 && (
                  <div style={{ padding: '8px 20px', textAlign: 'right', borderBottom: '1px solid #E2E8F0' }}>
                    <button
                      onClick={handleMarkAllTasksAsRead}
                      style={{ border: 'none', background: 'transparent', color: '#0D9488', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                    >
                      ✓ Đánh dấu tất cả đã đọc
                    </button>
                  </div>
                )}
                {taskNotifications.length === 0 ? (
                  <div
                    style={{
                      padding: '48px 20px',
                      textAlign: 'center',
                      color: '#94A3B8',
                      fontSize: 14,
                    }}
                  >
                    <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.5 }}>🔔</div>
                    <p style={{ margin: 0, fontWeight: 600 }}>Chưa có thông báo nào</p>
                    <p style={{ margin: '4px 0 0', fontSize: 12, fontWeight: 400 }}>
                      Tất cả thông báo sẽ xuất hiện tại đây
                    </p>
                  </div>
                ) : (
                  taskNotifications.slice(0, 10).map((notification, idx) => {
                    const localized = localizeNotification(notification);
                    return (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      style={{
                        padding: '16px 20px',
                        borderBottom:
                          idx < Math.min(taskNotifications.length, 10) - 1
                            ? '1px solid #E2E8F0'
                            : 'none',
                        background: !notification.isRead
                          ? '#F0FDFA'
                          : '#ffffff',
                        cursor: 'pointer',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLDivElement).style.background = '#F8FAFC';
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLDivElement).style.background = !notification.isRead
                          ? '#F0FDFA'
                          : '#ffffff';
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ fontSize: 16 }}>{getTaskNotificationIcon(notification.triggerType)}</span>
                            {!notification.isRead && (
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  background: '#EF4444',
                                  borderRadius: '50%',
                                  display: 'inline-block',
                                }}
                              />
                            )}
                            <p
                              style={{
                                margin: 0,
                                fontWeight: notification.isRead ? 600 : 700,
                                fontSize: 14,
                                color: notification.isRead ? '#475569' : '#1E293B',
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              {localized.title}
                            </p>
                          </div>
                          {localized.message && (
                            <p
                              style={{
                                margin: '4px 0 0',
                                fontSize: 12,
                                color: '#64748B',
                                lineHeight: 1.5,
                              }}
                            >
                              {localized.message}
                            </p>
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: 11,
                            color: '#94A3B8',
                            flexShrink: 0,
                            marginLeft: 8,
                            fontWeight: 500,
                          }}
                        >
                          {formatDate(notification.createdAt)}
                        </span>
                      </div>
                    </div>
                    );
                  })
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Global styles for animations and scrollbar */}
      <style jsx global>{`
        @keyframes pulse-badge {
          0%, 100% {
            box-shadow: 0 3px 8px rgba(239,68,68,0.5), 0 0 0 0 rgba(239,68,68,0.4);
          }
          50% {
            box-shadow: 0 3px 8px rgba(239,68,68,0.5), 0 0 0 6px rgba(239,68,68,0);
          }
        }
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .notification-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .notification-scroll::-webkit-scrollbar-track {
          background: #F1F5F9;
          border-radius: 10px;
        }
        .notification-scroll::-webkit-scrollbar-thumb {
          background: #CBD5E1;
          border-radius: 10px;
        }
        .notification-scroll::-webkit-scrollbar-thumb:hover {
          background: #94A3B8;
        }
      `}</style>
    </div>
  );
}
