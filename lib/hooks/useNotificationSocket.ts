'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';

export interface RealtimeNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

interface UseNotificationSocketOptions {
  userId: string | null;
  token?: string | null;
  onNotification?: (notification: RealtimeNotification) => void;
  enabled?: boolean;
}

/** Socket events emitted by tms-notification that carry a notification payload. */
export const NOTIFICATION_SOCKET_EVENTS = ['notification', 'notification:new'] as const;

/** Window CustomEvent name used to fan realtime notifications out to boards. */
export const TMS_REALTIME_EVENT = 'tms:realtime';

/**
 * Notification types that must update the unread badge immediately and be
 * re-broadcast as `tms:realtime` so boards (groups/projects/tasks) refresh.
 */
export function isBoardRealtimeType(type: string | null | undefined): boolean {
  if (!type) return false;
  if (type === 'INVITATION_ACCEPTED' || type === 'GROUP_INVITATION') return true;
  return /^task_/i.test(type) || type === 'subtask_member_added';
}

/** Extract the notification type from a `tms:realtime` CustomEvent detail. */
export function getRealtimeEventType(detail: unknown): string {
  if (!detail || typeof detail !== 'object') return '';
  const d = detail as Record<string, unknown>;
  return String(d.type || d.triggerType || '');
}

/**
 * Normalize a raw socket payload. Backend persists `triggerType`, legacy
 * emitters may send `type`, so both are accepted.
 */
export function normalizeRealtimeNotification(raw: unknown): RealtimeNotification {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: String(obj.id || ''),
    type: String(obj.type || obj.triggerType || 'unknown'),
    title: String(obj.title || ''),
    message: String(obj.message || ''),
    data: (obj.data as Record<string, unknown> | undefined) ?? obj,
    isRead: Boolean(obj.isRead ?? false),
    createdAt: String(obj.createdAt || new Date().toISOString()),
  };
}

export function useNotificationSocket({
  userId,
  token,
  onNotification,
  enabled = true,
}: UseNotificationSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const onNotificationRef = useRef(onNotification);
  const [isConnected, setIsConnected] = useState(false);
  // Dedupe: the same notification can arrive on both `notification` and `notification:new`.
  const recentIdsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  const disconnect = useCallback(() => {
    const socket = socketRef.current;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const connect = useCallback(() => {
    if (!userId || !enabled || typeof window === 'undefined') return;
    // Never open a second socket for the same hook instance
    if (socketRef.current) return;

    const wsUrl = process.env.NEXT_PUBLIC_NOTIFICATION_WS_URL || window.location.origin;

    const socket = io(`${wsUrl}/notifications`, {
      path: '/notification-ws/socket.io',
      withCredentials: true,
      ...(token ? { auth: { token } } : {}),
      query: { userId },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      randomizationFactor: 0.5,
      timeout: 20000,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      // Server auto-joins `user:${userId}` from the JWT; subscribe kept for compatibility
      socket.emit('notification:subscribe', { userId });
    });

    socket.on('disconnect', (reason) => {
      setIsConnected(false);
      // Server-initiated disconnects are not auto-retried by socket.io-client
      if (reason === 'io server disconnect') {
        setTimeout(() => {
          if (socketRef.current === socket && !socket.connected) socket.connect();
        }, 3000);
      }
    });

    socket.on('connect_error', (error) => {
      console.warn('[NotificationSocket] Connection error:', error.message);
      setIsConnected(false);
    });

    const handleIncoming = (raw: unknown) => {
      const normalized = normalizeRealtimeNotification(raw);
      if (normalized.id) {
        const now = Date.now();
        const seen = recentIdsRef.current;
        for (const [id, ts] of seen) {
          if (now - ts > 10000) seen.delete(id);
        }
        if (seen.has(normalized.id)) return;
        seen.set(normalized.id, now);
      }
      try {
        onNotificationRef.current?.(normalized);
      } catch (err) {
        console.error('[NotificationSocket] onNotification handler failed:', err);
      }
    };

    for (const evt of NOTIFICATION_SOCKET_EVENTS) {
      socket.on(evt, handleIncoming);
    }

    socketRef.current = socket;
  }, [userId, token, enabled]);

  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  // When the tab becomes visible / network comes back, make sure the socket is alive
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const revive = () => {
      if (document.hidden) return;
      const socket = socketRef.current;
      if (socket && !socket.connected) socket.connect();
      else if (!socket) connect();
    };
    document.addEventListener('visibilitychange', revive);
    window.addEventListener('online', revive);
    return () => {
      document.removeEventListener('visibilitychange', revive);
      window.removeEventListener('online', revive);
    };
  }, [connect]);

  return {
    isConnected,
    socket: socketRef.current,
    reconnect: () => {
      disconnect();
      connect();
    },
  };
}
