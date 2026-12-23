'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { GroupInvitation } from '@/lib/types/invitation';

export default function InvitationsPage() {
  const router = useRouter();
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending'>('pending');

  useEffect(() => {
    fetchInvitations();
  }, [filter]);

  const fetchInvitations = async () => {
    setLoading(true);
    try {
      const url =
        filter === 'all'
          ? '/api/invitations?includePast=true'
          : '/api/invitations';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setInvitations(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (id: string) => {
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const error = await res.json();
        alert(`Không thể chấp nhận lời mời: ${error.error || 'Lỗi không xác định'}`);
      }
    } catch {
      alert('Không thể chấp nhận lời mời');
    }
  };

  const handleReject = async (id: string) => {
    try {
      const res = await fetch(`/api/invitations/${id}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchInvitations();
      } else {
        const error = await res.json();
        alert(`Không thể từ chối lời mời: ${error.error || 'Lỗi không xác định'}`);
      }
    } catch {
      alert('Không thể từ chối lời mời');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return { label: 'Chờ phản hồi', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' };
      case 'accepted':
        return { label: 'Đã tham gia', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' };
      case 'rejected':
        return { label: 'Đã từ chối', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' };
      case 'expired':
        return { label: 'Hết hạn', bg: '#F1F5F9', color: '#64748B', border: '#E2E8F0' };
      default:
        return { label: status, bg: '#F1F5F9', color: '#475569', border: '#E2E8F0' };
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', fontFamily: 'var(--tms-font-sans)', padding: '24px 16px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#0F172A' }}>Lời mời tham gia nhóm</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#64748B' }}>Quản lý các lời mời cộng tác gửi đến tài khoản của bạn</p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/dashboard?view=groups')}
            style={{ padding: '8px 14px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 8, color: '#334155', fontSize: 13, fontWeight: 600, cursor: 'pointer', minHeight: 38 }}
          >
            ← Quay lại Nhóm
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 18, borderBottom: '1px solid #E2E8F0' }}>
          <button
            type="button"
            onClick={() => setFilter('pending')}
            style={{
              padding: '10px 14px',
              background: 'none',
              border: 'none',
              borderBottom: filter === 'pending' ? '2px solid #0D9488' : '2px solid transparent',
              color: filter === 'pending' ? '#0F766E' : '#64748B',
              fontWeight: 600,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            Đang chờ phản hồi
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            style={{
              padding: '10px 14px',
              background: 'none',
              border: 'none',
              borderBottom: filter === 'all' ? '2px solid #0D9488' : '2px solid transparent',
              color: filter === 'all' ? '#0F766E' : '#64748B',
              fontWeight: 600,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            Tất cả lịch sử
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px 16px', color: '#64748B', fontSize: 14 }}>
            Đang tải danh sách lời mời...
          </div>
        ) : invitations.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 20px', background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, color: '#64748B', fontSize: 14 }}>
            Hiện không có lời mời nào trong mục này.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {invitations.map((invitation) => {
              const badge = getStatusBadge(invitation.status);
              return (
                <div
                  key={invitation.id}
                  style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: 18, boxShadow: '0 1px 2px rgba(15,23,42,0.03)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0F172A' }}>{invitation.groupName}</h3>
                      <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748B' }}>
                        Người mời: <strong style={{ color: '#0F766E' }}>{invitation.inviterName}</strong>
                      </p>
                    </div>
                    <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                      {badge.label}
                    </span>
                  </div>

                  {invitation.message && (
                    <div style={{ marginBottom: 12, padding: '10px 12px', background: '#F8FAFC', borderLeft: '3px solid #0D9488', borderRadius: '0 8px 8px 0', fontSize: 13, color: '#334155' }}>
                      &ldquo;{invitation.message}&rdquo;
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 12, color: '#94A3B8' }}>
                    <span>Gửi lúc: {new Date(invitation.createdAt).toLocaleString('vi-VN')}</span>
                    {invitation.status === 'pending' && invitation.expiresAt && (
                      <span>Hết hạn: {new Date(invitation.expiresAt).toLocaleString('vi-VN')}</span>
                    )}
                  </div>

                  {invitation.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                      <button
                        type="button"
                        onClick={() => handleAccept(invitation.id)}
                        style={{ flex: 1, padding: '10px 16px', background: '#0D9488', color: '#FFFFFF', border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', minHeight: 42 }}
                      >
                        Chấp nhận tham gia
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(invitation.id)}
                        style={{ flex: 1, padding: '10px 16px', background: '#FFFFFF', color: '#DC2626', border: '1px solid #FECACA', borderRadius: 8, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', minHeight: 42 }}
                      >
                        Từ chối
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
