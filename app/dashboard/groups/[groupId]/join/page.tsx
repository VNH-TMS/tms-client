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
          // Not logged in, redirect to root login page
          router.push('/');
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
          width: 40, height: 40, border: '3px solid #E2E8F0',
          borderTop: '3px solid #0D9488', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        <p style={{ color: '#475569', marginTop: 14, fontSize: 14, fontWeight: 500 }}>
          {groupName ? `Đang tham gia nhóm "${groupName}"...` : 'Đang xử lý lời mời...'}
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
          background: '#FFFFFF', color: '#0F172A',
          padding: '22px 26px', borderRadius: 12,
          border: '1px solid #FECACA', maxWidth: 400, textAlign: 'center',
          boxShadow: '0 4px 16px rgba(15,23,42,0.06)'
        }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: '#DC2626', marginBottom: 8 }}>{error}</div>
          <button
            onClick={() => router.push('/dashboard?view=groups')}
            style={{
              background: '#0D9488', color: '#fff', border: 'none',
              borderRadius: 8, padding: '10px 18px', cursor: 'pointer',
              fontSize: 13.5, fontWeight: 600, marginTop: 12, minHeight: 42
            }}
          >
            Quay về Nhóm làm việc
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