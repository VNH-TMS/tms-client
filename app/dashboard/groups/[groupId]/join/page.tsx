'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function JoinGroupPage() {
  const router = useRouter();
  const params = useParams();
  const groupId = params?.groupId as string;
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [groupName, setGroupName] = useState('');

  useEffect(() => {
    if (!groupId) {
      setError('Link không hợp lệ');
      setLoading(false);
      return;
    }

    // Try to join the group automatically
    const joinGroup = async () => {
      try {
        // First check if user is logged in
        const authRes = await fetch('/api/auth/me');
        if (!authRes.ok) {
          // Not logged in, redirect to login with return URL
          const returnUrl = encodeURIComponent(window.location.pathname);
          router.push(`/login?redirect=${returnUrl}`);
          return;
        }

        // Try to join
        const joinRes = await fetch(`/api/groups/${groupId}/join`, {
          method: 'POST',
        });

        if (joinRes.ok) {
          const data = await joinRes.json();
          setGroupName(data.name || 'nhóm');
          setTimeout(() => {
            router.push(`/dashboard/groups/${groupId}`);
          }, 1500);
        } else if (joinRes.status === 409) {
          // Already a member
          const detailRes = await fetch(`/api/groups/${groupId}`);
          if (detailRes.ok) {
            const data = await detailRes.json();
            setGroupName(data.name || 'nhóm');
          }
          setTimeout(() => {
            router.push(`/dashboard/groups/${groupId}`);
          }, 1000);
        } else if (joinRes.status === 404) {
          setError('Nhóm không tồn tại hoặc đã bị xóa');
          setLoading(false);
        } else {
          throw new Error('Không thể tham gia nhóm');
        }
      } catch (err) {
        console.error('Join error:', err);
        setError('Có lỗi xảy ra khi tham gia nhóm');
        setLoading(false);
      }
    };

    joinGroup();
  }, [groupId, router]);

  if (loading) {
    return (
      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', background: '#F8FAFC'
      }}>
        <div style={{
          width: 48, height: 48, border: '4px solid #E2E8F0',
          borderTop: '4px solid #6366F1', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        <p style={{ color: '#64748B', marginTop: 16, fontSize: 15 }}>
          {groupName ? `Đang tham gia nhóm "${groupName}"...` : 'Đang xử lý...'}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', background: '#F8FAFC'
      }}>
        <div style={{
          background: '#FEE2E2', color: '#DC2626',
          padding: '16px 24px', borderRadius: 12,
          border: '1px solid #FCA5A5', maxWidth: 400, textAlign: 'center'
        }}>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>❌ {error}</div>
          <button
            onClick={() => router.push('/dashboard')}
            style={{
              background: '#DC2626', color: '#fff', border: 'none',
              borderRadius: 8, padding: '8px 16px', cursor: 'pointer',
              fontSize: 14, fontWeight: 500, marginTop: 12
            }}
          >
            Quay về Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      height: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', background: '#F8FAFC'
    }}>
      <div style={{
        background: '#D1FAE5', color: '#059669',
        padding: '16px 24px', borderRadius: 12,
        border: '1px solid #A7F3D0', textAlign: 'center'
      }}>
        <div style={{ fontSize: 18, fontWeight: 600 }}>
          ✓ Đã tham gia nhóm {groupName ? `"${groupName}"` : ''} thành công!
        </div>
        <div style={{ fontSize: 14, marginTop: 8 }}>Đang chuyển hướng...</div>
      </div>
    </div>
  );
}