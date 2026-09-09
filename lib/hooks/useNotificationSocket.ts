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
  token: string | null;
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
  const [isConnected, setIsConnected] = useState(false);

  const connect = useCallback(() => {
    if (!userId || !token || !enabled) return;

    // Determine WebSocket URL - connect directly to notification service
    // In production through Kong, or direct in dev
    const wsUrl =
      process.env.NEXT_PUBLIC_NOTIFICATION_WS_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      '';

    // Use custom path '/notification-ws' to avoid conflict with chat socket
    // Nginx config: location ^~ /notification-ws/socket.io proxies to tms-notification
    const socket = io(`${wsUrl}/notifications`, {
      path: '/notification-ws/socket.io',
      auth: { token },
      query: { userId },
      transports: ['websocket', 'polling'],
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

    // Listen for new notifications
    socket.on('notification:new', (notification: RealtimeNotification) => {
      console.log('[NotificationSocket] New notification:', notification);
      onNotification?.(notification);
    });

    socketRef.current = socket;
  }, [userId, token, enabled, onNotification]);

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