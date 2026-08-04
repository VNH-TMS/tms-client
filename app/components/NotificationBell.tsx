'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { GroupInvitation } from '@/lib/types/invitation';

const BellIcon = ({ hasNew }: { hasNew: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill={hasNew ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ transition: 'fill 0.2s ease' }}
  >
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export function NotificationBell() {
  const router = useRouter();
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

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

  useEffect(() => {
    fetchInvitations();
    const interval = setInterval(fetchInvitations, 30000);
    return () => clearInterval(interval);
  }, []);

  const pendingCount = invitations.filter((inv) => inv.status === 'pending').length;

  const handleAccept = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, { method: 'POST' });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const err = await res.json();
        alert(`Failed to accept: ${err.error || 'Unknown error'}`);
      }
    } catch {
      alert('Failed to accept invitation');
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
        alert(`Failed to reject: ${err.error || 'Unknown error'}`);
      }
    } catch {
      alert('Failed to reject invitation');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    const h = Math.floor(diff / 3600000);
    const d = Math.floor(diff / 86400000);
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    return `${d}d ago`;
  };

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      {/* ── Bell Button ── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        style={{
          position: 'relative',
          width: 40,
          height: 40,
          padding: 8,
          background: isOpen
            ? 'linear-gradient(135deg, #990ffa 0%, #7c3aed 100%)'
            : 'linear-gradient(135deg, rgba(153,15,250,0.1), rgba(124,58,237,0.08))',
          border: '1.5px solid #990ffa',
          borderRadius: 8,
          color: isOpen ? '#ffffff' : '#990ffa',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s ease',
          boxShadow: isOpen ? '0 4px 12px rgba(153,15,250,0.35)' : 'none',
        }}
        onMouseEnter={(e) => {
          if (!isOpen) {
            (e.currentTarget as HTMLButtonElement).style.background =
              'linear-gradient(135deg, #990ffa 0%, #7c3aed 100%)';
            (e.currentTarget as HTMLButtonElement).style.color = '#ffffff';
            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
            (e.currentTarget as HTMLButtonElement).style.boxShadow =
              '0 4px 12px rgba(153,15,250,0.35)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isOpen) {
            (e.currentTarget as HTMLButtonElement).style.background =
              'linear-gradient(135deg, rgba(153,15,250,0.1), rgba(124,58,237,0.08))';
            (e.currentTarget as HTMLButtonElement).style.color = '#990ffa';
            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
            (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none';
          }
        }}
      >
        <BellIcon hasNew={pendingCount > 0} />

        {/* Badge */}
        {pendingCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              padding: '0 4px',
              background: 'linear-gradient(135deg, #e60076 0%, #dc2626 100%)',
              color: '#ffffff',
              fontSize: 10,
              fontWeight: 800,
              borderRadius: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #ffffff',
              boxShadow: '0 2px 6px rgba(230,0,118,0.45)',
              lineHeight: 1,
            }}
          >
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        )}
      </button>

      {/* ── Dropdown ── */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 360,
            background: '#ffffff',
            borderRadius: 14,
            boxShadow:
              '0 8px 32px rgba(153,15,250,0.18), 0 2px 8px rgba(0,0,0,0.08)',
            border: '1.5px solid rgba(153,15,250,0.2)',
            zIndex: 50,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '14px 18px',
              background: 'linear-gradient(135deg, #990ffa 0%, #7c3aed 100%)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16 }}>🔔</span>
              <span
                style={{
                  fontWeight: 700,
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  fontFamily: 'Montserrat, sans-serif',
                }}
              >
                Group Invitations
              </span>
              {pendingCount > 0 && (
                <span
                  style={{
                    background: 'rgba(255,255,255,0.25)',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: 10,
                  }}
                >
                  {pendingCount} pending
                </span>
              )}
            </div>
            <button
              onClick={() => {
                setIsOpen(false);
                router.push('/dashboard/invitations');
              }}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: 6,
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '4px 10px',
                cursor: 'pointer',
                fontFamily: 'Montserrat, sans-serif',
                transition: 'background 0.15s',
              }}
            >
              View All →
            </button>
          </div>

          {/* List */}
          <div style={{ maxHeight: 380, overflowY: 'auto' }}>
            {invitations.length === 0 ? (
              <div
                style={{
                  padding: '36px 20px',
                  textAlign: 'center',
                  color: '#9ca3af',
                  fontSize: '0.88rem',
                }}
              >
                <div style={{ fontSize: 32, marginBottom: 10 }}>🎉</div>
                <p style={{ margin: 0, fontWeight: 500 }}>No invitations yet</p>
              </div>
            ) : (
              invitations.slice(0, 5).map((invitation, idx) => (
                <div
                  key={invitation.id}
                  style={{
                    padding: '14px 18px',
                    borderBottom:
                      idx < Math.min(invitations.length, 5) - 1
                        ? '1px solid #f3f4f6'
                        : 'none',
                    background:
                      invitation.status === 'pending' ? '#faf5ff' : '#ffffff',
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
                          fontSize: '0.88rem',
                          color: '#111827',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        👥 {invitation.groupName}
                      </p>
                      <p
                        style={{
                          margin: '2px 0 0',
                          fontSize: '0.78rem',
                          color: '#6b7280',
                        }}
                      >
                        from{' '}
                        <strong style={{ color: '#990ffa' }}>
                          {invitation.inviterName}
                        </strong>
                      </p>
                    </div>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        color: '#9ca3af',
                        flexShrink: 0,
                        marginLeft: 8,
                      }}
                    >
                      {formatDate(invitation.createdAt)}
                    </span>
                  </div>

                  {/* Message */}
                  {invitation.message && (
                    <p
                      style={{
                        margin: '6px 0',
                        fontSize: '0.78rem',
                        color: '#6b7280',
                        background: 'rgba(153,15,250,0.06)',
                        borderLeft: '2px solid #990ffa',
                        padding: '4px 8px',
                        borderRadius: '0 4px 4px 0',
                        fontStyle: 'italic',
                      }}
                    >
                      &ldquo;{invitation.message}&rdquo;
                    </p>
                  )}

                  {/* Actions */}
                  {invitation.status === 'pending' ? (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        onClick={() => handleAccept(invitation.id)}
                        disabled={loading}
                        style={{
                          flex: 1,
                          padding: '6px 0',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          background:
                            'linear-gradient(135deg, #990ffa 0%, #7c3aed 100%)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 7,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          opacity: loading ? 0.6 : 1,
                          fontFamily: 'Montserrat, sans-serif',
                          transition: 'all 0.15s',
                        }}
                      >
                        ✓ Accept
                      </button>
                      <button
                        onClick={() => handleReject(invitation.id)}
                        disabled={loading}
                        style={{
                          flex: 1,
                          padding: '6px 0',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          background: 'transparent',
                          color: '#e60076',
                          border: '1.5px solid #e60076',
                          borderRadius: 7,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          opacity: loading ? 0.6 : 1,
                          fontFamily: 'Montserrat, sans-serif',
                          transition: 'all 0.15s',
                        }}
                      >
                        ✕ Decline
                      </button>
                    </div>
                  ) : (
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 6,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 6,
                        background:
                          invitation.status === 'accepted'
                            ? 'rgba(16,185,129,0.12)'
                            : 'rgba(107,114,128,0.12)',
                        color:
                          invitation.status === 'accepted' ? '#059669' : '#6b7280',
                      }}
                    >
                      {invitation.status.toUpperCase()}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Backdrop */}
      {isOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 40 }}
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}