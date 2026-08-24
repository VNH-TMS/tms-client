"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { getChatSocketTicket } from "@/lib/api/chat";
import type { ChatMessage, ChatTypingEvent } from "@/lib/types/chat";

interface SocketResult {
  ok: boolean;
  error?: string;
}

interface JoinRoomResult extends SocketResult {
  roomId?: string;
}

interface UseChatSocketOptions {
  roomId: string | null;
  enabled?: boolean;
  onMessage: (message: ChatMessage) => void;
  onTyping?: (event: ChatTypingEvent) => void;
}

function chatSocketUrl(): string {
  return (
    process.env.NEXT_PUBLIC_CHAT_SOCKET_URL ||
    (typeof window === "undefined" ? "" : window.location.origin)
  );
}

export function useChatSocket({
  roomId,
  enabled = true,
  onMessage,
  onTyping,
}: UseChatSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef(roomId);
  const onMessageRef = useRef(onMessage);
  const onTypingRef = useRef(onTyping);
  const [isConnected, setIsConnected] = useState(false);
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
    if (!enabled) return;

    let disposed = false;
    const socket = io(`${chatSocketUrl()}/chat`, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      auth: async (callback) => {
        try {
          const { ticket } = await getChatSocketTicket();
          callback({ ticket });
        } catch {
          callback({});
        }
      },
    });

    socketRef.current = socket;
    socket.on("connect", () => {
      if (disposed) return;
      setIsConnected(true);
    });
    socket.on("disconnect", () => {
      if (!disposed) {
        setIsConnected(false);
        setJoinedRoomId(null);
      }
    });
    socket.on("chat:message", (message: ChatMessage) => {
      onMessageRef.current(message);
    });
    socket.on("chat:typing", (event: ChatTypingEvent) => {
      onTypingRef.current?.(event);
    });
    socket.connect();

    return () => {
      disposed = true;
      setIsConnected(false);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enabled]);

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
      socket.off("connect", joinRoom);
      if (socket.connected) socket.emit("chat:leave-room", { roomId });
    };
  }, [roomId]);

  const sendMessage = useCallback(
    (content: string): Promise<ChatMessage> =>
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
            { roomId, content },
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

  return {
    isConnected,
    isRoomReady: joinedRoomId === roomId,
    sendMessage,
    setTyping,
  };
}
