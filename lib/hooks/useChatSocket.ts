"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { getChatSocketTicket } from "@/lib/api/chat";
import type { ChatMessage, ChatTypingEvent, ChatMessagesReadEvent } from "@/lib/types/chat";

interface SocketResult {
  ok: boolean;
  error?: string;
}

interface JoinRoomResult extends SocketResult {
  roomId?: string;
}

interface UseChatSocketOptions {
  roomId: string | null;
  allRoomIds?: string[];
  enabled?: boolean;
  onMessage: (message: ChatMessage) => void;
  onTyping?: (event: ChatTypingEvent) => void;
  onMessagesRead?: (event: ChatMessagesReadEvent) => void;
  /** Fired when a room the user belongs to was created/reopened (e.g. a new DM). */
  onRoomUpdated?: (event: { roomId: string }) => void;
}

function chatSocketUrl(): string {
  return (
    process.env.NEXT_PUBLIC_CHAT_SOCKET_URL ||
    process.env.NEXT_PUBLIC_CHAT_WS_URL ||
    (typeof window === "undefined" ? "" : window.location.origin)
  );
}

export function useChatSocket({
  roomId,
  allRoomIds = [],
  enabled = true,
  onMessage,
  onTyping,
  onMessagesRead,
  onRoomUpdated,
}: UseChatSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef(roomId);
  const onMessageRef = useRef(onMessage);
  const onTypingRef = useRef(onTyping);
  const onMessagesReadRef = useRef(onMessagesRead);
  const onRoomUpdatedRef = useRef(onRoomUpdated);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [joinedRoomId, setJoinedRoomId] = useState<string | null>(null);

  useEffect(() => {
    roomRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onTypingRef.current = onTyping;
  }, [onTyping]);

  useEffect(() => {
    onMessagesReadRef.current = onMessagesRead;
  }, [onMessagesRead]);

  useEffect(() => {
    onRoomUpdatedRef.current = onRoomUpdated;
  }, [onRoomUpdated]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    const socket = io(`${chatSocketUrl()}/chat`, {
      autoConnect: false,
      path: "/socket.io",
      // polling FIRST so Socket.IO can complete the HTTP handshake
      // and obtain a session ID, then upgrade to websocket.
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      timeout: 15000,
      auth: async (callback) => {
        try {
          const { ticket } = await getChatSocketTicket();
          callback({ ticket });
        } catch (err) {
          console.warn("[ChatSocket] Failed to fetch socket ticket, connecting without auth", err);
          callback({});
        }
      },
    });

    socketRef.current = socket;
    socket.on("connect", () => {
      if (disposed) return;
      setIsConnected(true);
      setConnectionError(null);
    });
    socket.on("connect_error", (error: Error) => {
      if (!disposed) {
        setIsConnected(false);
        setConnectionError(error.message || "Unable to connect to realtime chat");
      }
    });
    socket.on("disconnect", (reason: string) => {
      if (!disposed) {
        setIsConnected(false);
        setJoinedRoomId(null);
        if (reason === "io server disconnect") {
          setConnectionError("Realtime chat connection was rejected");
        }
      }
    });
    socket.on("chat:message", (message: ChatMessage) => {
      onMessageRef.current(message);
    });
    socket.on("chat:typing", (event: ChatTypingEvent) => {
      onTypingRef.current?.(event);
    });
    socket.on("chat:messages-read", (event: ChatMessagesReadEvent) => {
      onMessagesReadRef.current?.(event);
    });
    socket.on("chat:room-updated", (event: { roomId: string }) => {
      onRoomUpdatedRef.current?.(event);
    });
    socket.connect();

    return () => {
      disposed = true;
      setIsConnected(false);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enabled]);

  // Join ALL rooms so we receive real-time messages from every room
  const allRoomIdsKey = allRoomIds.join(",");
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || allRoomIds.length === 0) return;

    const joinAllRooms = () => {
      for (const rid of allRoomIds) {
        socket.timeout(10000).emit(
          "chat:join-room",
          { roomId: rid },
          () => {
            // silently join; we track selected room separately
          }
        );
      }
    };

    if (socket.connected) joinAllRooms();
    socket.on("connect", joinAllRooms);
    return () => {
      socket.off("connect", joinAllRooms);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRoomIdsKey]);

  useEffect(() => {
    const socket = socketRef.current;
    setJoinedRoomId(null);
    if (!socket || !roomId) return;

    const joinRoom = () => {
      socket
        .timeout(10000)
        .emit("chat:join-room", { roomId }, (error: Error | null, result: JoinRoomResult) => {
          if (!error && result?.ok && result.roomId === roomId) {
            setJoinedRoomId(roomId);
          }
        });
    };

    if (socket.connected) joinRoom();
    socket.on("connect", joinRoom);
    return () => {
      // Keep the old room subscribed: the all-room effect owns room membership
      // so unread messages are still received after changing the active room.
      socket.off("connect", joinRoom);
    };
  }, [roomId]);

  const sendMessage = useCallback(
    (content: string, mentionUserIds?: string[]): Promise<ChatMessage> =>
      new Promise((resolve, reject) => {
        const socket = socketRef.current;
        if (!roomId || !socket?.connected) {
          reject(new Error("Chat connection is not available"));
          return;
        }

        socket
          .timeout(10000)
          .emit(
            "chat:send-message",
            {
              roomId,
              content,
              ...(mentionUserIds && mentionUserIds.length > 0 ? { mentionUserIds } : {}),
            },
            (error: Error | null, result: SocketResult & { message?: ChatMessage }) => {
              if (error) {
                reject(new Error("Message delivery timed out"));
              } else if (!result?.ok || !result.message) {
                reject(new Error(result?.error || "Unable to send message"));
              } else {
                resolve(result.message);
              }
            }
          );
      }),
    [roomId]
  );

  const setTyping = useCallback(
    (isTyping: boolean) => {
      if (roomId && socketRef.current?.connected) {
        socketRef.current.emit("chat:typing", { roomId, isTyping });
      }
    },
    [roomId]
  );

  const markRead = useCallback(
    (targetRoomId: string) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit("chat:mark-read", { roomId: targetRoomId });
      }
    },
    []
  );

  return {
    isConnected,
    connectionError,
    isRoomReady: joinedRoomId === roomId,
    sendMessage,
    setTyping,
    markRead,
  };
}
