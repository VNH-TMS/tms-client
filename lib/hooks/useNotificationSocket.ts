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

export function useNotificationSocket({
  userId,
  token,
  onNotification,
  enabled = true,
}: UseNotificationSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const onNotificationRef = useRef(onNotification);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  const connect = useCallback(() => {
    if (!userId || !enabled) return;

    const wsUrl =
      process.env.NEXT_PUBLIC_NOTIFICATION_WS_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '');

    const socket = io(`${wsUrl}/notifications`, {
      path: '/notification-ws/socket.io',
      withCredentials: true,
      ...(token ? { auth: { token } } : {}),
      query: { userId },
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    });

    socket.on('connect', () => {
      console.log('[NotificationSocket] Connected:', socket.id);
      setIsConnected(true);

      // Subscribe to user's notification channel
      socket.emit('notification:subscribe', { userId });
    });

    socket.on('disconnect', (reason) => {
      console.log('[NotificationSocket] Disconnected:', reason);
      setIsConnected(false);
    });

    socket.on('connect_error', (error) => {
      console.error('[NotificationSocket] Connection error:', error.message);
      setIsConnected(false);
    });

    const handleIncoming = (raw: Record<string, unknown>) => {
      const normalized: RealtimeNotification = {
        id: String(raw.id || ''),
        type: String(raw.type || raw.triggerType || 'unknown'),
        title: String(raw.title || ''),
        message: String(raw.message || ''),
        data: (raw.data as Record<string, unknown> | undefined) ?? raw,
        isRead: Boolean(raw.isRead ?? false),
        createdAt: String(raw.createdAt || new Date().toISOString()),
      };
      onNotificationRef.current?.(normalized);
    };

    socket.on('notification', handleIncoming);
    socket.on('notification:new', handleIncoming);

    socketRef.current = socket;
  }, [userId, token, enabled]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    isConnected,
    socket: socketRef.current,
    reconnect: () => {
      disconnect();
      connect();
    },
  };
}