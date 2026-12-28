'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useThemeLocale } from './ThemeLocaleContext';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle() {
  const { t } = useThemeLocale();
  const [status, setStatus] = useState<
    'checking' | 'unsupported' | 'ios-needs-install' | 'off' | 'on' | 'denied'
  >('checking');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const checkState = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const ua = window.navigator.userAgent || '';
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' &&
        window.navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;

    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      setStatus(isIOS && !isStandalone ? 'ios-needs-install' : 'unsupported');
      return;
    }

    if (Notification.permission === 'denied') {
      setStatus('denied');
      return;
    }

    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        setStatus('on');
        // Keep backend user mapping synced with current logged-in session
        void fetch('/api/notifications/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(existing.toJSON()),
        }).catch(() => undefined);
      } else {
        setStatus('off');
      }
    } catch {
      setStatus('unsupported');
    }
  }, []);

  useEffect(() => {
    void checkState();
  }, [checkState]);

  const handleToggle = async () => {
    setHint(null);

    if (status === 'ios-needs-install') {
      setHint(
        t(
          'Trên iPhone: mở bằng Safari → bấm nút Chia sẻ → "Thêm vào MH chính", sau đó mở app từ màn hình chính rồi bấm Bật Push.',
          'On iPhone: open in Safari → tap Share → "Add to Home Screen", then open from Home Screen and tap Enable Push.',
        ),
      );
      return;
    }

    if (status === 'denied') {
      setHint(
        t(
          'Bạn đã chặn thông báo trong cài đặt trình duyệt/điện thoại. Hãy bật lại quyền Thông báo cho trang này.',
          'Notifications are blocked in browser/OS settings. Please re-enable notifications for this site.',
        ),
      );
      return;
    }

    if (busy || status === 'unsupported' || status === 'checking') return;

    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      await navigator.serviceWorker.ready;

      if (status === 'on') {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch('/api/notifications/push/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          }).catch(() => undefined);
          await sub.unsubscribe().catch(() => undefined);
        }
        setStatus('off');
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatus(perm === 'denied' ? 'denied' : 'off');
        return;
      }

      const keyRes = await fetch('/api/notifications/push/vapid-public-key', {
        cache: 'no-store',
      });
      const keyData = (await keyRes.json().catch(() => null)) as {
        enabled?: boolean;
        publicKey?: string | null;
      } | null;

      if (!keyRes.ok || !keyData?.publicKey) {
        setHint(
          t(
            'Máy chủ chưa bật khóa VAPID Push.',
            'Server VAPID Push key is not active yet.',
          ),
        );
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });

      const saveRes = await fetch('/api/notifications/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      if (saveRes.ok) {
        setStatus('on');
      } else {
        setHint(
          t(
            'Không lưu được đăng ký thông báo đẩy.',
            'Failed to save push subscription.',
          ),
        );
      }
    } catch {
      setHint(
        t(
          'Thiết bị hoặc trình duyệt chưa hỗ trợ đăng ký Push.',
          'Push subscription failed on this browser/device.',
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  if (status === 'checking' || status === 'unsupported') return null;

  const isOn = status === 'on';

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        title={
          isOn
            ? t('Đang nhận thông báo đẩy trên thiết bị này (bấm để tắt)', 'Receiving push notifications on this device (click to disable)')
            : t('Bật thông báo pop-up trên điện thoại / trình duyệt', 'Enable pop-up push notifications on phone / browser')
        }
        style={{
          background: isOn ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.14)',
          border: isOn
            ? '1px solid rgba(52, 211, 153, 0.55)'
            : '1px solid rgba(255,255,255,0.22)',
          color: '#ffffff',
          height: 30,
          padding: '0 10px',
          borderRadius: 8,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          fontSize: 11.5,
          fontWeight: 600,
          cursor: busy ? 'wait' : 'pointer',
          marginRight: 6,
          whiteSpace: 'nowrap',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: isOn ? '#34D399' : '#CBD5E1',
          }}
        />
        {busy
          ? '...'
          : isOn
            ? t('Push: Bật', 'Push: ON')
            : t('Bật Push', 'Enable Push')}
      </button>
      {hint && (
        <div
          style={{
            marginTop: 6,
            maxWidth: 260,
            fontSize: 11,
            lineHeight: 1.35,
            color: '#FEF3C7',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(251, 191, 36, 0.4)',
            borderRadius: 6,
            padding: '6px 8px',
            textAlign: 'left',
          }}
        >
          {hint}
        </div>
      )}
    </div>
  );
}
