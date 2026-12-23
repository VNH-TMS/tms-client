"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createChatMessage, getChatMessages, getChatRooms, markRoomAsRead } from "@/lib/api/chat";
import { useChatSocket } from "@/lib/hooks/useChatSocket";
import type { ChatMessage, ChatRoom, ChatTypingEvent, ChatMessagesReadEvent, ReadReceiptUser } from "@/lib/types/chat";
import styles from "./ChatPanel.module.css";

function appendMessage(messages: ChatMessage[], message: ChatMessage): ChatMessage[] {
  if (messages.some((existing) => existing.id === message.id)) return messages;
  return [...messages, message].sort(
    (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  );
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/**
 * Format "đã xem" label based on who has read the message.
 * - 1 person: "Leader đã xem"
 * - 2 people: "Leader, A đã xem"
 * - 3+ people: "Leader, A và N người nữa đã xem"
 */
/**
 * Format "đã xem" label based on who has read the message.
 * Filters out:
 *  - the message sender (they wrote it, no need to say "sender đã xem")
 *  - the current viewer (I'm looking at the chat right now, obviously I've seen it)
 */
function formatSeenLabel(
  readers: ReadReceiptUser[],
  senderId: string,
  currentUserId: string | null,
): string | null {
  const otherReaders = readers.filter(
    (r) => r.userId !== senderId && r.userId !== currentUserId,
  );
  if (otherReaders.length === 0) return null;

  const names = otherReaders.map((r) => r.userName);

  if (names.length === 1) {
    return `${names[0]} đã xem`;
  }
  if (names.length === 2) {
    return `${names[0]}, ${names[1]} đã xem`;
  }
  const remaining = names.length - 2;
  return `${names[0]}, ${names[1]} và ${remaining} người nữa đã xem`;
}

export function ChatPanel({
  userName,
  fullPage = false,
}: {
  userName: string;
  fullPage?: boolean;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(fullPage);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [showMobileRooms, setShowMobileRooms] = useState(true);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;

  const onMessage = useCallback(
    (message: ChatMessage) => {
      // Only append the message to the visible list when the chat panel
      // is open AND the message belongs to the currently selected room.
      if (isOpen && message.roomId === selectedRoomId) {
        setMessages((current) => appendMessage(current, message));
      }

      // Increment the unread counter UNLESS user is actively viewing that room.
      // This means: show notification even when chat is closed OR when viewing a different room.
      const isViewingThisRoom = isOpen && message.roomId === selectedRoomId;
      if (!isViewingThisRoom && message.senderId !== currentUserId) {
        setUnreadCounts((current) => ({
          ...current,
          [message.roomId]: (current[message.roomId] || 0) + 1,
        }));
      }

      // Auto mark-read: when viewing this room and receiving a message from
      // someone else, tell the backend so the sender sees "đã xem" in realtime.
      // Debounced to avoid spamming the API when multiple messages arrive quickly.
      if (isViewingThisRoom && message.senderId !== currentUserId) {
        if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
        markReadTimerRef.current = setTimeout(() => {
          void markRoomAsRead(message.roomId).catch(() => {});
        }, 300);
      }

      // Update the room list sidebar to show the latest message preview.
      setRooms((current) =>
        current
          .map((room) =>
            room.id === message.roomId
              ? { ...room, updatedAt: message.createdAt, lastMessage: message }
              : room
          )
          .sort(
            (first, second) =>
              new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime()
          )
      );
    },
    [isOpen, selectedRoomId, currentUserId]
  );

  const onTyping = useCallback(
    (event: ChatTypingEvent) => {
      if (event.roomId !== selectedRoomId || event.userId === currentUserId) return;
      setTypingUsers((current) => {
        const next = { ...current };
        if (event.isTyping) next[event.userId] = event.userName;
        else delete next[event.userId];
        return next;
      });
    },
    [currentUserId, selectedRoomId]
  );

  const onMessagesRead = useCallback(
    (event: ChatMessagesReadEvent) => {
      // No need to check event.roomId vs selectedRoomId:
      // messages state only contains the current room's messages,
      // so non-matching messageIds simply won't match any msg.id.
      // Removing the roomId guard avoids stale-closure issues where
      // the ref still points at a callback with an outdated selectedRoomId.
      setMessages((current) => {
        let changed = false;
        const next = current.map((msg) => {
          if (!event.messageIds.includes(msg.id)) return msg;
          const existingReaders = msg.readBy ?? [];
          if (existingReaders.some((r) => r.userId === event.reader.userId)) return msg;
          changed = true;
          return { ...msg, readBy: [...existingReaders, event.reader] };
        });
        return changed ? next : current;
      });
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    void fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load current user");
        return response.json() as Promise<{ id: string }>;
      })
      .then(({ id }) => {
        if (isMounted) setCurrentUserId(id);
      })
      .catch(() => {
        if (isMounted) setCurrentUserId(null);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const allRoomIds = rooms.map((room) => room.id);

  const { isConnected, connectionError, isRoomReady, sendMessage, setTyping, markRead } = useChatSocket({
    roomId: selectedRoomId,
    allRoomIds,
    enabled: true,
    onMessage,
    onTyping,
    onMessagesRead,
  });

  const loadRooms = useCallback(async () => {
    setError(null);
    try {
      const nextRooms = await getChatRooms();
      setRooms(nextRooms);
      
      const serverUnreads: Record<string, number> = {};
      for (const room of nextRooms) {
        if (room.unreadCount && room.unreadCount > 0) {
          serverUnreads[room.id] = room.unreadCount;
        }
      }
      setUnreadCounts((current) => {
        const merged = { ...serverUnreads };
        for (const [roomId, count] of Object.entries(current)) {
          if (!(roomId in merged) && count > 0) {
            merged[roomId] = count;
          }
        }
        return merged;
      });

      setSelectedRoomId((current) =>
        current && nextRooms.some((room) => room.id === current)
          ? current
          : (nextRooms[0]?.id ?? null)
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load chats");
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (isOpen) void loadRooms();
  }, [isOpen, loadRooms]);

  useEffect(() => {
    if (!selectedRoomId || !isOpen) {
      setMessages([]);
      return;
    }

    // Clear unread count when switching to this room
    setUnreadCounts((current) => {
      if (!current[selectedRoomId]) return current;
      const next = { ...current };
      delete next[selectedRoomId];
      return next;
    });

    void markRoomAsRead(selectedRoomId).catch(() => {});
    markRead(selectedRoomId);

    let cancelled = false;
    setIsLoading(true);
    setMessages([]);
    setError(null);
    void getChatMessages(selectedRoomId)
      .then((page) => {
        if (!cancelled) {
          setMessages(page.messages.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          ));
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load messages");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      setTypingUsers({});
    };
  // NOTE: isConnected intentionally excluded — socket reconnections should
  // NOT re-fetch messages (that clears in-flight readBy updates from realtime
  // events). Messages are re-fetched only when selectedRoomId or isOpen change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, markRead, selectedRoomId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUsers]);

  useEffect(
    () => () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    },
    []
  );

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      setTyping(true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      setTyping(false);
    }, 1200);
  };

  const stopTyping = () => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      setTyping(false);
    }
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !selectedRoomId || isSending) return;

    setIsSending(true);
    setError(null);
    stopTyping();
    try {
      const message = isRoomReady
        ? await sendMessage(content)
        : await createChatMessage(selectedRoomId, content);
      setMessages((current) => appendMessage(current, message));
      setDraft("");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Unable to send message");
    } finally {
      setIsSending(false);
    }
  };

  const typingLabel = Object.values(typingUsers).join(", ");

  const handleToggle = () => {
    if (!fullPage && window.matchMedia("(max-width: 1024px)").matches) {
      router.push("/chat");
      return;
    }
    setIsOpen((current) => !current);
  };

  const selectRoom = (roomId: string) => {
    setSelectedRoomId(roomId);
    if (fullPage && window.matchMedia("(max-width: 640px)").matches) {
      setShowMobileRooms(false);
    }
  };

  // Total unread count for badge on toggle button
  const totalUnread = Object.values(unreadCounts).reduce((sum, n) => sum + n, 0);

  return (
    <aside className={`${styles.container} ${isOpen ? styles.containerOpen : ""} ${fullPage ? styles.fullPage : ""}`}>
      {!fullPage && (
        <button
          type="button"
          className={styles.toggle}
          onClick={handleToggle}
          aria-expanded={isOpen}
          aria-controls="chat-panel"
          title={isOpen ? "Thu gọn chat" : "Mở chat"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.8 9.8 0 0 1-4.2-1.1L3 20l1.3-4.2A8.2 8.2 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z" />
            <path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" />
          </svg>
          {totalUnread > 0 && <span className={styles.badge}>{totalUnread > 99 ? "99+" : totalUnread}</span>}
        </button>
      )}

      {isOpen && !fullPage && <button className={styles.backdrop} onClick={() => setIsOpen(false)} aria-label="Đóng chat" />}

      {isOpen && (
        <section id="chat-panel" className={styles.panel} aria-label="Realtime chat">
          <header className={styles.panelHeader}>
            <div>
              <strong>Trò chuyện nhóm</strong>
              <p>{isConnected ? "Đang kết nối trực tuyến" : connectionError ? "Mất kết nối tức thì" : "Đang kết nối…"}</p>
            </div>
            {!fullPage && (
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Thu gọn chat">
                ×
              </button>
            )}
          </header>

          {error && <p className={styles.error}>{error}</p>}
          {connectionError && <p className={styles.error}>Kết nối trò chuyện tạm gián đoạn: {connectionError}</p>}

          <div className={styles.content}>
            <nav
              className={`${styles.roomList} ${fullPage && !showMobileRooms ? styles.mobileHidden : ""}`}
              aria-label="Danh sách nhóm chat"
            >
              {rooms.length === 0 ? (
                <p className={styles.empty}>Chưa có cuộc trò chuyện nào.</p>
              ) : (
                rooms.map((room) => {
                  const roomUnread = unreadCounts[room.id] || 0;
                  const preview = room.lastMessage
                    ? `${room.lastMessage.senderName || "Thành viên"}: ${room.lastMessage.content}`
                    : `${room.memberCount} thành viên`;
                  return (
                    <button
                      type="button"
                      key={room.id}
                      className={room.id === selectedRoomId ? styles.roomActive : styles.room}
                      onClick={() => selectRoom(room.id)}
                    >
                      <div className={styles.roomHeader}>
                        <strong>{room.name}</strong>
                        {roomUnread > 0 && (
                          <span className={styles.roomBadge}>
                            {roomUnread > 99 ? "99+" : roomUnread}
                          </span>
                        )}
                      </div>
                      <span>{preview}</span>
                    </button>
                  );
                })
              )}
            </nav>

            <div
              className={`${styles.conversation} ${fullPage && showMobileRooms ? styles.mobileHidden : ""}`}
            >
              {selectedRoom ? (
                <>
                  <div className={styles.conversationHeader}>
                    {fullPage && (
                      <button
                        type="button"
                        className={styles.backButton}
                        onClick={() => setShowMobileRooms(true)}
                        aria-label="Quay lại danh sách cuộc trò chuyện"
                      >
                        ←
                      </button>
                    )}
                    <strong>{selectedRoom.name}</strong>
                    <span>{selectedRoom.memberCount} thành viên</span>
                  </div>
                  <div className={styles.messages}>
                    {isLoading ? (
                      <p className={styles.empty}>Đang tải tin nhắn…</p>
                    ) : messages.length === 0 ? (
                      <p className={styles.empty}>Hãy bắt đầu cuộc trò chuyện.</p>
                    ) : (
                      (() => {
                        // Compute "đã xem" label only for the LAST message in the room.
                        // If someone has read the last message, they've seen everything above it.
                        const lastMessage = messages[messages.length - 1];
                        const lastSeenLabel =
                          lastMessage?.readBy
                            ? formatSeenLabel(lastMessage.readBy, lastMessage.senderId, currentUserId)
                            : null;

                        return messages.map((message, index) => {
                          const isOwnMessage = message.senderId === currentUserId;
                          const isLast = index === messages.length - 1;
                          return (
                            <div key={message.id}>
                              <div
                                className={isOwnMessage ? styles.messageRowOwn : styles.messageRow}
                              >
                                <article
                                  className={isOwnMessage ? styles.messageOwn : styles.message}
                                  aria-label={
                                    isOwnMessage
                                      ? "Tin nhắn của bạn"
                                      : `Tin nhắn từ ${message.senderName || "thành viên nhóm"}`
                                  }
                                >
                                  <strong className={styles.senderName}>
                                    {isOwnMessage ? "Bạn" : message.senderName || "Thành viên nhóm"}
                                  </strong>
                                  <p>{message.content}</p>
                                  <time>{formatTime(message.createdAt)}</time>
                                </article>
                              </div>
                              {isLast && lastSeenLabel && (
                                <span className={styles.seenLabel}>✓ {lastSeenLabel}</span>
                              )}
                            </div>
                          );
                        });
                      })()
                    )}
                    {typingLabel && <p className={styles.typing}>{typingLabel} đang nhập…</p>}
                    <div ref={bottomRef} />
                  </div>
                  <form className={styles.composer} onSubmit={handleSend}>
                    <input
                      value={draft}
                      onChange={(event) => handleDraftChange(event.target.value)}
                      onBlur={stopTyping}
                      placeholder="Nhập tin nhắn…"
                      maxLength={4000}
                      disabled={isSending}
                    />
                    <button type="submit" disabled={!draft.trim() || isSending}>
                      Gửi
                    </button>
                  </form>
                </>
              ) : (
                <p className={styles.empty}>Chọn một nhóm để trò chuyện.</p>
              )}
            </div>
          </div>
        </section>
      )}
    </aside>
  );
}
