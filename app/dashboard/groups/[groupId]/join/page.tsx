'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useThemeLocale } from '../../../../components/ThemeLocaleContext';

function JoinGroupContent() {
  const { t } = useThemeLocale();
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const groupId = params?.groupId as string;
  const token = searchParams?.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [groupName, setGroupName] = useState('');
  const [pendingApproval, setPendingApproval] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!groupId) {
      setError(t('Link mời không hợp lệ', 'Invalid invite link'));
      setLoading(false);
      return;
    }

    let cancelled = false;

    const joinGroup = async () => {
      try {
        const authRes = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!authRes.ok) {
          router.push('/');
          return;
        }

        const joinRes = await fetch(`/api/groups/${groupId}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          cache: 'no-store',
        });

        const data = await joinRes.json().catch(() => ({}));
        if (cancelled) return;

        if (joinRes.ok) {
          const resolvedName = data.groupName || data.name || t('nhóm', 'group');
          setGroupName(resolvedName);
          if (data.pendingApproval) {
            setPendingApproval(true);
            setStatusMessage(
              data.message ||
                t(
                  'Yêu cầu tham gia nhóm đã được gửi. Vui lòng chờ Trưởng nhóm phê duyệt.',
                  'Your request to join has been sent. Please wait for the Group Leader to approve.',
                ),
            );
            setLoading(false);
            return;
          }

          setStatusMessage(data.message || '');
          setLoading(false);
          setTimeout(() => {
            if (!cancelled) {
              router.push(`/dashboard/groups/${groupId}`);
            }
          }, 1300);
          return;
        }

        if (joinRes.status === 409) {
          setGroupName(data.groupName || data.name || t('nhóm', 'group'));
          setLoading(false);
          setTimeout(() => {
            if (!cancelled) {
              router.push(`/dashboard/groups/${groupId}`);
            }
          }, 1000);
          return;
        }

        if (joinRes.status === 404) {
          setError(
            data.message ||
              t('Nhóm không tồn tại hoặc đã bị xóa', 'Group does not exist or was deleted'),
          );
          setLoading(false);
          return;
        }

        setError(
          data.message ||
            data.error ||
            t(
              'Link mời không hợp lệ hoặc đã bị tắt bởi Trưởng nhóm',
              'Invite link is invalid or disabled by the Group Leader',
            ),
        );
        setLoading(false);
      } catch (err) {
        console.error('Join error:', err);
        if (!cancelled) {
          setError(
            t('Có lỗi kết nối khi tham gia nhóm', 'Connection error while joining group'),
          );
          setLoading(false);
        }
      }
    };

    void joinGroup();
    return () => {
      cancelled = true;
    };
  }, [groupId, token, router, t]);

  if (loading) {
    return (
      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', background: 'var(--tms-bg)'
      }}>
        <div style={{
          width: 40, height: 40, border: '3px solid var(--tms-border)',
          borderTop: '3px solid #0D9488', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        <p style={{ color: 'var(--tms-text-secondary)', marginTop: 14, fontSize: 14, fontWeight: 500 }}>
          {groupName
            ? t(`Đang xử lý tham gia nhóm "${groupName}"...`, `Joining "${groupName}"...`)
            : t('Đang kiểm tra lời mời tham gia nhóm...', 'Verifying group invite link...')}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', background: 'var(--tms-bg)', padding: 16
      }}>
        <div style={{
          background: 'var(--tms-surface)', color: 'var(--tms-text)',
          padding: '24px 28px', borderRadius: 12,
          border: '1px solid var(--tms-danger-border)', maxWidth: 420, textAlign: 'center',
          boxShadow: 'var(--tms-shadow-md)'
        }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tms-danger-text)', marginBottom: 8 }}>
            {t('Không thể tham gia nhóm', 'Unable to Join Group')}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--tms-text-secondary)', lineHeight: 1.5 }}>
            {error}
          </div>
          <button
            onClick={() => router.push('/dashboard?view=groups')}
            style={{
              background: '#0D9488', color: '#fff', border: 'none',
              borderRadius: 8, padding: '10px 18px', cursor: 'pointer',
              fontSize: 13.5, fontWeight: 600, marginTop: 16, minHeight: 42
            }}
          >
            {t('Quay về Nhóm làm việc', 'Back to Workgroups')}
          </button>
        </div>
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', background: 'var(--tms-bg)', padding: 16
      }}>
        <div style={{
          background: 'var(--tms-surface)', color: 'var(--tms-text)',
          padding: '24px 28px', borderRadius: 12,
          border: '1px solid var(--tms-primary-border)', maxWidth: 440, textAlign: 'center',
          boxShadow: 'var(--tms-shadow-md)'
        }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 42, height: 42, borderRadius: 999,
            background: 'var(--tms-primary-soft)', color: 'var(--tms-primary-text)',
            fontWeight: 700, fontSize: 18, marginBottom: 12
          }}>
            ✓
          </div>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--tms-text)', marginBottom: 8 }}>
            {t(
              `Đã gửi yêu cầu vào nhóm "${groupName}"`,
              `Join request sent to "${groupName}"`,
            )}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--tms-text-secondary)', lineHeight: 1.55 }}>
            {statusMessage}
          </div>
          <button
            onClick={() => router.push('/dashboard?view=groups')}
            style={{
              background: '#0D9488', color: '#fff', border: 'none',
              borderRadius: 8, padding: '10px 20px', cursor: 'pointer',
              fontSize: 13.5, fontWeight: 600, marginTop: 18, minHeight: 42
            }}
          >
            {t('Về trang Nhóm làm việc', 'Go to Workgroups')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      height: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', background: 'var(--tms-bg)', padding: 16
    }}>
      <div style={{
        background: 'var(--tms-success-soft)', color: 'var(--tms-success-text)',
        padding: '18px 26px', borderRadius: 12,
        border: '1px solid var(--tms-success-border)', textAlign: 'center',
        maxWidth: 420
      }}>
        <div style={{ fontSize: 17, fontWeight: 700 }}>
          ✓ {t(
            `Đã tham gia nhóm ${groupName ? `"${groupName}"` : ''} thành công!`,
            `Joined ${groupName ? `"${groupName}"` : 'group'} successfully!`,
          )}
        </div>
        <div style={{ fontSize: 13.5, marginTop: 6, opacity: 0.9 }}>
          {statusMessage || t('Đang chuyển vào không gian nhóm...', 'Redirecting to group workspace...')}
        </div>
      </div>
    </div>
  );
}

export default function JoinGroupPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--tms-bg)',
          }}
        />
      }
    >
      <JoinGroupContent />
    </Suspense>
  );
}
