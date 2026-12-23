'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ProjectBoardView from '../../ProjectBoardView';

interface GroupDetails {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
}

export default function GroupHierarchyPage() {
  const params = useParams();
  const groupId = params.groupId as string;

  const [groupDetails, setGroupDetails] = useState<GroupDetails | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Get current user
        const authRes = await fetch('/api/auth/me');
        if (!authRes.ok) {
          throw new Error('Not authenticated');
        }
        const authData = await authRes.json();
        setCurrentUserId(authData.id);

        // 2. Fetch group details
        const groupResponse = await fetch(`/api/groups/${groupId}`);
        if (!groupResponse.ok) {
          throw new Error('Failed to load group');
        }
        const group = await groupResponse.json();
        setGroupDetails(group);
      } catch (err: any) {
        console.error('Failed to load group data:', err);
        setError(err.message || 'Failed to load group');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [groupId]);

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', fontFamily: 'var(--tms-font-sans)' }}>
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, border: '3px solid #E2E8F0', borderTopColor: '#0D9488', borderRadius: '50%', animation: 'tmsSpin 0.8s linear infinite' }} />
          <style>{`@keyframes tmsSpin { to { transform: rotate(360deg); } }`}</style>
          <p style={{ color: '#475569', fontSize: 14, fontWeight: 500, margin: 0 }}>Đang tải không gian nhóm...</p>
        </div>
      </div>
    );
  }

  if (error || !groupDetails || !currentUserId) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', padding: 16, fontFamily: 'var(--tms-font-sans)' }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: '24px 28px', maxWidth: 400, width: '100%', textAlign: 'center', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
          <p style={{ color: '#0F172A', fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>Không thể tải thông tin nhóm</p>
          <p style={{ color: '#64748B', fontSize: 13.5, margin: '0 0 18px' }}>{error || 'Bạn chưa đăng nhập hoặc không có quyền truy cập nhóm này.'}</p>
          <a
            href="/dashboard?view=groups"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#0D9488', color: '#FFFFFF', padding: '10px 18px', borderRadius: 8, fontSize: 13.5, fontWeight: 600, minHeight: 40 }}
          >
            Quay lại Nhóm làm việc
          </a>
        </div>
      </div>
    );
  }

  const isOwner = groupDetails.ownerId === currentUserId;

  return (
    <Suspense fallback={null}>
      <ProjectBoardView
        groupId={groupId}
        groupName={groupDetails.name}
        isOwner={isOwner}
        currentUserId={currentUserId}
      />
    </Suspense>
  );
}