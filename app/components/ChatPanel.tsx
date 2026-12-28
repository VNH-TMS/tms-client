"use client";

import { ChangeEvent, FormEvent, MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createChatMessage, createDirectRoom, getChatMessages, getChatRooms, markRoomAsRead, setChatRoomMute, uploadChatAttachment } from "@/lib/api/chat";
import { useChatSocket } from "@/lib/hooks/useChatSocket";
import type { ChatAttachment, ChatMessage, ChatMuteDuration, ChatRoom, ChatTypingEvent, ChatMessagesReadEvent, ReadReceiptUser } from "@/lib/types/chat";
import { useThemeLocale } from "./ThemeLocaleContext";
import styles from "./ChatPanel.module.css";

type ChatTab = "group" | "direct";

interface UserSearchResult {
  id: string;
  username?: string;
  name?: string;
  displayName?: string;
  email?: string;
}

interface GroupMemberItem {
  id: string;
  userId: string;
  username?: string | null;
  role?: string;
}

interface DirectMenuState {
  userId: string;
  name: string;
  x: number;
  y: number;
}

function isDirectRoom(room: ChatRoom): boolean {
  return room.roomType === "direct";
}

function roomLabel(room: ChatRoom): string {
  return room.displayName || room.peerName || room.name;
}

function upsertRoom(rooms: ChatRoom[], room: ChatRoom): ChatRoom[] {
  const exists = rooms.some((item) => item.id === room.id);
  const next = exists
    ? rooms.map((item) => (item.id === room.id ? { ...item, ...room } : item))
    : [room, ...rooms];
  return next.sort(
    (first, second) => new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime()
  );
}

function appendMessage(messages: ChatMessage[], message: ChatMessage): ChatMessage[] {
  if (messages.some((existing) => existing.id === message.id)) return messages;
  return [...messages, message].sort(
    (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  );
}

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Compress large photos (such as 24MP iPhone HEIF/JPEG/PNG transcoded by Safari)
 * to crisp HD JPEG (max 1920px, quality 0.82) before upload.
 */
async function compressImageIfNeeded(file: File): Promise<File> {
  const isImage =
    file.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!isImage || file.type === "image/gif" || /\.gif$/i.test(file.name)) {
    return file;
  }
  if (file.size <= 1.8 * 1024 * 1024 && !/\.(heic|heif)$/i.test(file.name)) {
    return file;
  }
  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const MAX_DIM = 1920;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
            const compressed = new File([blob], `${baseName}.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(compressed.size < file.size ? compressed : file);
          },
          "image/jpeg",
          0.82,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function attachmentBadge(mimeType: string, name: string): { label: string; kind: "pdf" | "doc" | "xls" | "file" } {
  const lower = name.toLowerCase();
  if (mimeType.includes("pdf") || lower.endsWith(".pdf")) return { label: "PDF", kind: "pdf" };
  if (mimeType.includes("word") || lower.endsWith(".doc") || lower.endsWith(".docx")) return { label: "DOC", kind: "doc" };
  if (mimeType.includes("excel") || mimeType.includes("spreadsheet") || lower.endsWith(".xls") || lower.endsWith(".xlsx")) return { label: "XLS", kind: "xls" };
  return { label: "FILE", kind: "file" };
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/**
 * Format the "seen" status label based on who has read the message.
 * Filters out:
 *  - the message sender (they wrote it, no need to say "sender seen")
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
  userName: _userName,
  fullPage = false,
}: {
  userName: string;
  fullPage?: boolean;
}) {
  const { t } = useThemeLocale();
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
  const [isNarrowMobile, setIsNarrowMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 640px)").matches : false
  );
  const [activeTab, setActiveTab] = useState<ChatTab>("group");
  const [searchQuery, setSearchQuery] = useState("");
  const [userResults, setUserResults] = useState<UserSearchResult[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isMembersOpen, setIsMembersOpen] = useState(false);
  const [members, setMembers] = useState<GroupMemberItem[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [directMenu, setDirectMenu] = useState<DirectMenuState | null>(null);
  const [isOpeningDirect, setIsOpeningDirect] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState<ChatAttachment | null>(null);
  const [isMuteMenuOpen, setIsMuteMenuOpen] = useState(false);
  const [isUpdatingMute, setIsUpdatingMute] = useState(false);
  const [selectedMentions, setSelectedMentions] = useState<Map<string, string>>(new Map());
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roomsRef = useRef<ChatRoom[]>([]);
  const isOpenRef = useRef(isOpen);
  const activeTabRef = useRef<ChatTab>(activeTab);
  const selectedRoomIdRef = useRef<string | null>(selectedRoomId);
  const isConversationVisibleRef = useRef(false);
  const pendingRoomIdRef = useRef<string | null>(null);

  // Capture ?roomId= deep-link from Web Push notifications on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paramRoomId = params.get("roomId")?.trim();
    if (paramRoomId) {
      pendingRoomIdRef.current = paramRoomId;
    }

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type !== "TMS_OPEN_URL" || !data.url) return;
      try {
        const parsed = new URL(data.url, window.location.origin);
        if (parsed.pathname === "/chat") {
          const nextRoomId = parsed.searchParams.get("roomId")?.trim();
          if (nextRoomId) {
            pendingRoomIdRef.current = nextRoomId;
            setIsOpen(true);
            void loadRoomsRef.current();
          }
        }
      } catch {
        // ignore malformed message URL
      }
    };
    navigator.serviceWorker?.addEventListener("message", onSwMessage);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, []);

  // Apply pending ?roomId= deep-link once rooms are loaded
  useEffect(() => {
    const targetRoomId = pendingRoomIdRef.current;
    if (!targetRoomId || rooms.length === 0) return;
    const targetRoom = rooms.find((room) => room.id === targetRoomId);
    if (!targetRoom) return;

    pendingRoomIdRef.current = null;
    setActiveTab(isDirectRoom(targetRoom) ? "direct" : "group");
    setSearchQuery("");
    setUserResults([]);
    setSelectedRoomId(targetRoom.id);
    if (fullPage && typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches) {
      setShowMobileRooms(false);
    }
    if (typeof window !== "undefined" && window.location.search.includes("roomId=")) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("roomId");
      window.history.replaceState({}, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    }
  }, [rooms, fullPage]);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    selectedRoomIdRef.current = selectedRoomId;
  }, [selectedRoomId]);

  useEffect(() => {
    const checkViewport = () => {
      setIsNarrowMobile(window.matchMedia("(max-width: 640px)").matches);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  const isConversationVisible =
    isOpen && (!fullPage || !isNarrowMobile || !showMobileRooms);
  isConversationVisibleRef.current = isConversationVisible;

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;

  const onMessage = useCallback(
    (message: ChatMessage) => {
      if (isConversationVisible && message.roomId === selectedRoomId) {
        setMessages((current) => appendMessage(current, message));
      }

      const isViewingThisRoom = isConversationVisible && message.roomId === selectedRoomId;
      if (!isViewingThisRoom && message.senderId !== currentUserId) {
        setUnreadCounts((current) => ({
          ...current,
          [message.roomId]: (current[message.roomId] || 0) + 1,
        }));
      }

      if (isViewingThisRoom && message.senderId !== currentUserId) {
        if (markReadTimerRef.current) clearTimeout(markReadTimerRef.current);
        markReadTimerRef.current = setTimeout(() => {
          void markRoomAsRead(message.roomId).catch(() => {});
        }, 300);
      }

      if (!roomsRef.current.some((room) => room.id === message.roomId)) {
        void loadRoomsRef.current();
        return;
      }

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
    [isConversationVisible, selectedRoomId, currentUserId]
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

  const loadRoomsRef = useRef<() => Promise<void>>(async () => {});
  const onRoomUpdated = useCallback(() => {
    void loadRoomsRef.current();
  }, []);

  const { isConnected, connectionError, isRoomReady, sendMessage, setTyping, markRead } = useChatSocket({
    roomId: selectedRoomId,
    allRoomIds,
    enabled: true,
    onMessage,
    onTyping,
    onMessagesRead,
    onRoomUpdated,
  });

  const loadRooms = useCallback(async () => {
    setError(null);
    try {
      const nextRooms = await getChatRooms();
      setRooms(nextRooms);

      const viewingRoomId = isConversationVisibleRef.current
        ? selectedRoomIdRef.current
        : null;
      const serverUnreads: Record<string, number> = {};
      for (const room of nextRooms) {
        if (room.id === viewingRoomId) continue;
        if (room.unreadCount && room.unreadCount > 0) {
          serverUnreads[room.id] = room.unreadCount;
        }
      }
      setUnreadCounts(serverUnreads);

      const narrowNow =
        typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;
      setSelectedRoomId((current) => {
        if (current && nextRooms.some((room) => room.id === current)) {
          return current;
        }
        if (narrowNow || (!isOpenRef.current && !fullPage)) {
          return null;
        }
        // Only auto-select an already-read room in the active tab so unread badges
        // on Group ("Nhóm") and Personal ("Cá nhân") are never wiped silently.
        const currentTab = activeTabRef.current;
        const safeDefault = nextRooms.find((room) => {
          const inTab = currentTab === "direct" ? isDirectRoom(room) : !isDirectRoom(room);
          return inTab && !(room.unreadCount && room.unreadCount > 0);
        });
        return safeDefault?.id ?? null;
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách chat");
    }
  }, [fullPage]);

  useEffect(() => {
    loadRoomsRef.current = loadRooms;
  }, [loadRooms]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (isOpen) void loadRooms();
  }, [isOpen, loadRooms]);

  useEffect(() => {
    const syncOnWake = () => {
      if (document.visibilityState === "visible") {
        void loadRoomsRef.current();
      }
    };
    window.addEventListener("focus", syncOnWake);
    document.addEventListener("visibilitychange", syncOnWake);
    return () => {
      window.removeEventListener("focus", syncOnWake);
      document.removeEventListener("visibilitychange", syncOnWake);
    };
  }, []);

  useEffect(() => {
    if (!selectedRoomId || !isConversationVisible) {
      if (!isOpen) setMessages([]);
      return;
    }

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
          setMessages(
            page.messages.sort(
              (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            )
          );
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Không thể tải tin nhắn");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      setTypingUsers({});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConversationVisible, isOpen, markRead, selectedRoomId]);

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
    // Detect active @mention token at the end of draft
    const match = value.match(/(?:^|\s)@([^\s@]{0,30})$/);
    if (match && selectedRoom && !isDirectRoom(selectedRoom)) {
      setMentionQuery((match[1] ?? "").toLowerCase());
    } else {
      setMentionQuery(null);
    }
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

    const mentionUserIds = Array.from(selectedMentions.entries())
      .filter(([, label]) => content.includes(`@${label}`))
      .map(([id]) => id);

    setIsSending(true);
    setError(null);
    setMentionQuery(null);
    stopTyping();
    try {
      const message = isRoomReady
        ? await sendMessage(content, mentionUserIds)
        : await createChatMessage(selectedRoomId, content, mentionUserIds);
      setMessages((current) => appendMessage(current, message));
      setDraft("");
      setSelectedMentions(new Map());
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Không thể gửi tin nhắn");
    } finally {
      setIsSending(false);
    }
  };

  const handleSelectMention = (member: GroupMemberItem) => {
    const label = (member.username || "").trim();
    if (!label || !member.userId) return;
    setDraft((prev) => prev.replace(/(?:^|(\s))@[^\s@]*$/, `$1@${label} `));
    setSelectedMentions((prev) => {
      const next = new Map(prev);
      next.set(member.userId, label);
      return next;
    });
    setMentionQuery(null);
  };

  const isRoomMuted = (room: ChatRoom | null | undefined): boolean => {
    if (!room?.mutedUntil) return false;
    const ts = new Date(room.mutedUntil).getTime();
    return Number.isFinite(ts) && ts > Date.now();
  };

  const handleMuteRoom = async (duration: ChatMuteDuration) => {
    if (!selectedRoomId || isUpdatingMute) return;
    setIsUpdatingMute(true);
    setIsMuteMenuOpen(false);
    setError(null);
    try {
      const { mutedUntil } = await setChatRoomMute(selectedRoomId, duration);
      setRooms((current) =>
        current.map((r) => (r.id === selectedRoomId ? { ...r, mutedUntil } : r)),
      );
    } catch (muteError) {
      setError(
        muteError instanceof Error
          ? muteError.message
          : t("Không thể cập nhật cài đặt thông báo.", "Unable to update notification settings."),
      );
    } finally {
      setIsUpdatingMute(false);
    }
  };

  const cleanupRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const startVoiceRecording = async () => {
    if (!selectedRoomId || isRecording || isUploading) return;
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        t(
          "Trình duyệt này chưa hỗ trợ ghi âm.",
          "Voice recording is not supported in this browser.",
        ),
      );
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelRecordRef.current = false;

      const mimeOptions = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const pickedMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) || "";
      const recorder = pickedMime
        ? new MediaRecorder(stream, { mimeType: pickedMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const shouldCancel = cancelRecordRef.current;
        const mime = recorder.mimeType || pickedMime || "audio/mp4";
        const ext = mime.includes("webm") ? ".webm" : mime.includes("ogg") ? ".ogg" : ".mp4";
        const blob = new Blob(audioChunksRef.current, { type: mime.split(";")[0] });
        cleanupRecording();
        if (shouldCancel || blob.size === 0 || !selectedRoomId) return;

        const voiceFile = new File([blob], `voice-${Date.now()}${ext}`, {
          type: mime.split(";")[0],
          lastModified: Date.now(),
        });
        setIsUploading(true);
        void uploadChatAttachment(selectedRoomId, voiceFile)
          .then((msg) => setMessages((current) => appendMessage(current, msg)))
          .catch((err) => {
            setError(
              err instanceof Error
                ? err.message
                : t("Không thể gửi tin nhắn thoại.", "Unable to send voice message."),
            );
          })
          .finally(() => setIsUploading(false));
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      cleanupRecording();
      setError(
        t(
          "Không thể truy cập micro. Vui lòng cấp quyền micro trong cài đặt trình duyệt.",
          "Microphone access denied. Please allow microphone permission.",
        ),
      );
    }
  };

  const stopVoiceRecording = (cancel: boolean) => {
    cancelRecordRef.current = cancel;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    } else {
      cleanupRecording();
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";
    if (!selectedFile || !selectedRoomId || isUploading) return;

    setIsUploading(true);
    setError(null);
    try {
      const fileToUpload = await compressImageIfNeeded(selectedFile);
      if (fileToUpload.size > MAX_UPLOAD_BYTES) {
        const sizeMb = (fileToUpload.size / (1024 * 1024)).toFixed(1);
        setError(
          t(
            `Hình ảnh/tệp quá nặng (${sizeMb} MB). Giới hạn tối đa là 25 MB.`,
            `File is too large (${sizeMb} MB). Maximum size is 25 MB.`,
          ),
        );
        return;
      }

      const message = await uploadChatAttachment(selectedRoomId, fileToUpload, draft.trim() || undefined);
      setMessages((current) => appendMessage(current, message));
      setDraft("");
    } catch (uploadError) {
      const raw = uploadError instanceof Error ? uploadError.message : "";
      console.error("[ChatPanel] Attachment upload error:", raw);
      setError(
        raw && raw !== "Failed to fetch"
          ? raw
          : t(
              "Lỗi kết nối khi tải tệp lên. Vui lòng thử lại hoặc chọn tệp nhẹ hơn.",
              "Connection error while uploading file. Please retry or choose a smaller file.",
            ),
      );
    } finally {
      setIsUploading(false);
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

  const handleExitFullPage = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/dashboard");
    }
  };

  const handleHeaderBack = () => {
    if (fullPage && isNarrowMobile && !showMobileRooms) {
      setShowMobileRooms(true);
      setSelectedRoomId(null);
      return;
    }
    handleExitFullPage();
  };

  const selectRoom = (roomId: string) => {
    setSelectedRoomId(roomId);
    if (fullPage && window.matchMedia("(max-width: 640px)").matches) {
      setShowMobileRooms(false);
    }
  };

  const totalUnread = Object.values(unreadCounts).reduce((sum, n) => sum + n, 0);

  // ── Tabs / search / direct messages ──────────────────────────────────────
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRooms = useMemo(
    () =>
      rooms.filter((room) => {
        const matchesTab = activeTab === "direct" ? isDirectRoom(room) : !isDirectRoom(room);
        if (!matchesTab) return false;
        if (!normalizedQuery) return true;
        return roomLabel(room).toLowerCase().includes(normalizedQuery);
      }),
    [rooms, activeTab, normalizedQuery]
  );

  const tabUnread = useMemo(() => {
    const totals: Record<ChatTab, number> = { group: 0, direct: 0 };
    for (const room of rooms) {
      totals[isDirectRoom(room) ? "direct" : "group"] += unreadCounts[room.id] || 0;
    }
    return totals;
  }, [rooms, unreadCounts]);

  useEffect(() => {
    if (activeTab !== "direct" || !normalizedQuery) {
      setUserResults([]);
      setIsSearchingUsers(false);
      return;
    }
    const controller = new AbortController();
    setIsSearchingUsers(true);
    const timer = setTimeout(() => {
      void fetch(`/api/users/search?q=${encodeURIComponent(searchQuery.trim())}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => (response.ok ? ((await response.json()) as UserSearchResult[]) : []))
        .then((users) => {
          setUserResults(
            (Array.isArray(users) ? users : []).filter(
              (user) => user?.id && user.id !== currentUserId
            )
          );
        })
        .catch(() => {
          if (!controller.signal.aborted) setUserResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearchingUsers(false);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, normalizedQuery, searchQuery, currentUserId]);

  const openDirectChat = useCallback(
    async (targetUserId: string, targetUserName: string) => {
      setDirectMenu(null);
      if (!targetUserId || targetUserId === currentUserId || isOpeningDirect) return;
      setIsOpeningDirect(true);
      setError(null);
      try {
        const room = await createDirectRoom(targetUserId, targetUserName);
        setRooms((current) => upsertRoom(current, room));
        setActiveTab("direct");
        setSearchQuery("");
        setUserResults([]);
        setIsMembersOpen(false);
        setSelectedRoomId(room.id);
        if (fullPage && window.matchMedia("(max-width: 640px)").matches) {
          setShowMobileRooms(false);
        }
      } catch (directError) {
        setError(
          directError instanceof Error
            ? directError.message
            : t("Không thể mở cuộc trò chuyện riêng", "Unable to open direct chat")
        );
      } finally {
        setIsOpeningDirect(false);
      }
    },
    [currentUserId, fullPage, isOpeningDirect, t]
  );

  const openDirectMenu = (
    event: ReactMouseEvent<HTMLElement>,
    userId: string,
    name: string
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (!userId || userId === currentUserId) return;
    setDirectMenu({ userId, name, x: event.clientX, y: event.clientY });
  };

  useEffect(() => {
    if (!directMenu) return;
    const close = () => setDirectMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [directMenu]);

  const selectedGroupId =
    selectedRoom && !isDirectRoom(selectedRoom) ? selectedRoom.groupId : null;

  useEffect(() => {
    setIsMembersOpen(false);
    setIsMuteMenuOpen(false);
    setMentionQuery(null);
    setSelectedMentions(new Map());
    setMembers([]);
    setMembersError(null);
  }, [selectedRoomId]);

  useEffect(() => {
    if (!selectedGroupId) return;
    let cancelled = false;
    setMembersLoading(true);
    setMembersError(null);
    void fetch(`/api/groups/${encodeURIComponent(selectedGroupId)}/members`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("members");
        const data = (await response.json()) as unknown;
        const list = Array.isArray(data)
          ? data
          : Array.isArray((data as { members?: unknown })?.members)
            ? (data as { members: unknown[] }).members
            : [];
        return list as GroupMemberItem[];
      })
      .then((list) => {
        if (!cancelled) setMembers(list.filter((member) => member?.userId));
      })
      .catch(() => {
        if (!cancelled) {
          setMembersError(t("Không thể tải danh sách thành viên", "Unable to load members"));
        }
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGroupId, t]);

  const handleTabChange = (tab: ChatTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setSearchQuery("");
    setUserResults([]);
  };

  const existingDmPeerIds = new Set(
    rooms.filter(isDirectRoom).map((room) => room.peerUserId).filter(Boolean) as string[]
  );
  const selectedRoomTitle = selectedRoom ? roomLabel(selectedRoom) : "";
  const selectedRoomSubtitle = selectedRoom
    ? isDirectRoom(selectedRoom)
      ? t("Tin nhắn riêng", "Direct message")
      : `${selectedRoom.memberCount} ${t("thành viên", "members")}`
    : "";

  return (
    <aside className={`${styles.container} ${fullPage ? styles.fullPage : ""}`}>
      {!fullPage && (
        <button
          type="button"
          className={`${styles.toggle} ${isOpen ? styles.toggleActive : ""}`}
          onClick={handleToggle}
          aria-expanded={isOpen}
          aria-controls="chat-panel"
          title={isOpen ? t("Thu gọn chat", "Close chat") : t("Mở chat", "Open chat")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.8 9.8 0 0 1-4.2-1.1L3 20l1.3-4.2A8.2 8.2 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z" />
            <path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" />
          </svg>
          {totalUnread > 0 && (
            <span className={styles.badge}>{totalUnread > 99 ? "99+" : totalUnread}</span>
          )}
        </button>
      )}

      {isOpen && !fullPage && (
        <button
          type="button"
          className={styles.backdrop}
          onClick={() => setIsOpen(false)}
          aria-label="Đóng chat"
        />
      )}

      {isOpen && (
        <section id="chat-panel" className={styles.panel} aria-label="Trò chuyện nhóm">
          <header className={styles.panelHeader}>
            <div className={styles.headerLeftGroup}>
              {fullPage && (
                <button
                  type="button"
                  className={styles.headerIconBtn}
                  onClick={handleHeaderBack}
                  aria-label={
                    isNarrowMobile && !showMobileRooms
                      ? "Quay lại danh sách nhóm chat"
                      : "Quay lại bảng điều khiển"
                  }
                  title={
                    isNarrowMobile && !showMobileRooms
                      ? "Danh sách nhóm"
                      : "Quay lại"
                  }
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 12H5" />
                    <path d="m12 19-7-7 7-7" />
                  </svg>
                </button>
              )}

              <div className={styles.headerTitleBlock}>
                <strong>
                  {fullPage && isNarrowMobile && !showMobileRooms && selectedRoom
                    ? selectedRoomTitle
                    : t("Trò chuyện nhóm", "Group Chat")}
                </strong>
                <p className={styles.statusLine}>
                  <span className={isConnected ? styles.onlineDot : styles.offlineDot} />
                  <span>
                    {fullPage && isNarrowMobile && !showMobileRooms && selectedRoom
                      ? selectedRoomSubtitle
                      : isConnected
                        ? t("Đang kết nối trực tuyến", "Connected live")
                        : connectionError
                          ? t("Mất kết nối tức thì", "Realtime disconnected")
                          : t("Đang kết nối…", "Connecting…")}
                  </span>
                </p>
              </div>
            </div>

            {fullPage && isNarrowMobile && !showMobileRooms && selectedGroupId && (
              <button
                type="button"
                className={`${styles.headerIconBtn} ${isMembersOpen ? styles.headerIconBtnActive : ""}`}
                onClick={() => setIsMembersOpen((current) => !current)}
                aria-expanded={isMembersOpen}
                aria-label={t("Thành viên", "Members")}
                title={t("Thành viên", "Members")}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </button>
            )}

            {!fullPage && (
              <button
                type="button"
                className={styles.headerIconBtn}
                onClick={() => setIsOpen(false)}
                aria-label="Đóng khung trò chuyện"
                title="Đóng"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}
          </header>

          {error && <p className={styles.error}>{error}</p>}
          {connectionError && (
            <p className={styles.error}>Kết nối trò chuyện tạm gián đoạn: {connectionError}</p>
          )}

          <div className={styles.content}>
            <nav
              className={`${styles.roomList} ${fullPage && !showMobileRooms ? styles.mobileHidden : ""}`}
              aria-label="Danh sách nhóm chat"
            >
              <div className={styles.roomListTools}>
                <div className={styles.tabs} role="tablist" aria-label={t("Loại hội thoại", "Conversation type")}>
                  {(["group", "direct"] as ChatTab[]).map((tab) => {
                    const count = tabUnread[tab];
                    const labelText = tab === "group" ? t("Nhóm", "Groups") : t("Cá nhân", "Direct");
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab}
                        aria-label={count > 0 ? `${labelText} (${count})` : labelText}
                        className={activeTab === tab ? styles.tabActive : styles.tab}
                        onClick={() => handleTabChange(tab)}
                      >
                        <span>{labelText}</span>
                        {count > 0 && (
                          <span className={styles.tabBadge}>
                            {count > 99 ? "99+" : count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="search"
                  className={styles.searchInput}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={
                    activeTab === "group"
                      ? t("Tìm nhóm…", "Search groups…")
                      : t("Tìm người hoặc tin nhắn riêng…", "Search people or chats…")
                  }
                  aria-label={t("Tìm kiếm hội thoại", "Search conversations")}
                />
              </div>

              {activeTab === "direct" && normalizedQuery && (
                <div className={styles.userResults}>
                  <p className={styles.sectionLabel}>{t("Người dùng", "People")}</p>
                  {isSearchingUsers ? (
                    <p className={styles.emptySmall}>{t("Đang tìm…", "Searching…")}</p>
                  ) : userResults.length === 0 ? (
                    <p className={styles.emptySmall}>{t("Không tìm thấy người dùng.", "No users found.")}</p>
                  ) : (
                    userResults.map((user) => {
                      const name = user.displayName || user.name || user.username || user.email || user.id;
                      return (
                        <button
                          type="button"
                          key={user.id}
                          className={styles.userResult}
                          disabled={isOpeningDirect}
                          onClick={() => void openDirectChat(user.id, name)}
                        >
                          <span className={styles.userAvatar} aria-hidden="true">
                            {(name.trim().charAt(0) || "U").toUpperCase()}
                          </span>
                          <span className={styles.userResultBody}>
                            <strong>{name}</strong>
                            <span>
                              {existingDmPeerIds.has(user.id)
                                ? t("Mở cuộc trò chuyện", "Open conversation")
                                : user.username
                                  ? `@${user.username}`
                                  : t("Nhắn riêng", "Message")}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                  <p className={styles.sectionLabel}>{t("Hội thoại", "Conversations")}</p>
                </div>
              )}

              {visibleRooms.length === 0 ? (
                <p className={styles.empty}>
                  {normalizedQuery
                    ? t("Không có hội thoại phù hợp.", "No matching conversations.")
                    : activeTab === "direct"
                      ? t("Chưa có tin nhắn riêng. Tìm người để bắt đầu.", "No direct messages yet. Search for someone to start.")
                      : t("Chưa có cuộc trò chuyện nào.", "No chat rooms yet.")}
                </p>
              ) : (
                visibleRooms.map((room) => {
                  const roomUnread = unreadCounts[room.id] || 0;
                  const isRoomSelected =
                    room.id === selectedRoomId &&
                    (!fullPage || !isNarrowMobile || !showMobileRooms);
                  const isDirect = isDirectRoom(room);
                  const label = roomLabel(room);
                  const lastSender =
                    room.lastMessage?.senderId === currentUserId
                      ? t("Bạn", "You")
                      : room.lastMessage?.senderName || t("Thành viên", "Member");
                  const preview = room.lastMessage
                    ? isDirect && room.lastMessage.senderId !== currentUserId
                      ? room.lastMessage.content
                      : `${lastSender}: ${room.lastMessage.content}`
                    : isDirect
                      ? t("Tin nhắn riêng", "Direct message")
                      : `${room.memberCount} ${t("thành viên", "members")}`;
                  const initial = (label.trim().charAt(0) || "N").toUpperCase();

                  return (
                    <button
                      type="button"
                      key={room.id}
                      className={isRoomSelected ? styles.roomActive : styles.room}
                      onClick={() => selectRoom(room.id)}
                    >
                      <span
                        className={`${styles.roomAvatar} ${isDirect ? styles.roomAvatarDirect : ""}`}
                        aria-hidden="true"
                      >
                        {initial}
                      </span>
                      <div className={styles.roomBody}>
                        <div className={styles.roomHeader}>
                          <strong className={roomUnread > 0 ? styles.roomNameUnread : undefined}>
                            {label}
                            {isRoomMuted(room) && (
                              <span
                                className={styles.mutedIcon}
                                title={t("Đang tắt thông báo", "Muted")}
                                aria-label={t("Đang tắt thông báo", "Muted")}
                              >
                                🔕
                              </span>
                            )}
                          </strong>
                          {roomUnread > 0 && (
                            <span className={styles.roomBadge}>
                              {roomUnread > 99 ? "99+" : roomUnread}
                            </span>
                          )}
                        </div>
                        <span className={roomUnread > 0 ? styles.roomPreviewUnread : undefined}>
                          {preview}
                        </span>
                      </div>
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
                  {!(fullPage && isNarrowMobile) && (
                    <div className={styles.conversationHeader}>
                      <div className={styles.conversationTitle}>
                        <strong>{selectedRoomTitle}</strong>
                        <span>{selectedRoomSubtitle}</span>
                      </div>
                      <div className={styles.conversationActions}>
                        <div className={styles.muteWrapper}>
                          <button
                            type="button"
                            className={`${styles.membersBtn} ${isRoomMuted(selectedRoom) ? styles.muteBtnActive : ""}`}
                            onClick={() => setIsMuteMenuOpen((v) => !v)}
                            disabled={isUpdatingMute}
                            title={isRoomMuted(selectedRoom) ? t("Đang tắt thông báo", "Notifications muted") : t("Tắt thông báo", "Mute notifications")}
                            aria-label={t("Tùy chọn thông báo phòng", "Room notification settings")}
                          >
                            {isRoomMuted(selectedRoom) ? (
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                                <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
                                <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
                                <path d="M18 8a6 6 0 0 0-9.33-5" />
                                <line x1="1" y1="1" x2="23" y2="23" />
                              </svg>
                            ) : (
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                              </svg>
                            )}
                          </button>
                          {isMuteMenuOpen && (
                            <div className={styles.muteMenu} role="menu">
                              {isRoomMuted(selectedRoom) && (
                                <button type="button" role="menuitem" onClick={() => void handleMuteRoom("off")}>
                                  {t("Bật lại thông báo", "Unmute notifications")}
                                </button>
                              )}
                              <button type="button" role="menuitem" onClick={() => void handleMuteRoom("1h")}>
                                {t("Tắt 1 giờ", "Mute for 1 hour")}
                              </button>
                              <button type="button" role="menuitem" onClick={() => void handleMuteRoom("8h")}>
                                {t("Tắt 8 giờ", "Mute for 8 hours")}
                              </button>
                              <button type="button" role="menuitem" onClick={() => void handleMuteRoom("24h")}>
                                {t("Tắt 24 giờ", "Mute for 24 hours")}
                              </button>
                              <button type="button" role="menuitem" onClick={() => void handleMuteRoom("forever")}>
                                {t("Tắt đến khi bật lại", "Mute until turned on")}
                              </button>
                            </div>
                          )}
                        </div>
                        {selectedGroupId && (
                          <button
                            type="button"
                            className={`${styles.membersBtn} ${isMembersOpen ? styles.membersBtnActive : ""}`}
                            onClick={() => setIsMembersOpen((current) => !current)}
                            aria-expanded={isMembersOpen}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                              <circle cx="9" cy="7" r="4" />
                              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                            {t("Thành viên", "Members")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {isMembersOpen && selectedGroupId && (
                    <div className={styles.membersPanel} role="dialog" aria-label={t("Thành viên nhóm", "Group members")}>
                      <div className={styles.membersPanelHeader}>
                        <strong>
                          {t("Thành viên", "Members")}
                          {members.length > 0 ? ` (${members.length})` : ""}
                        </strong>
                        <button
                          type="button"
                          className={styles.membersClose}
                          onClick={() => setIsMembersOpen(false)}
                          aria-label={t("Đóng", "Close")}
                        >
                          ×
                        </button>
                      </div>
                      <div className={styles.membersList}>
                        {membersLoading ? (
                          <p className={styles.emptySmall}>{t("Đang tải…", "Loading…")}</p>
                        ) : membersError ? (
                          <p className={styles.emptySmall}>{membersError}</p>
                        ) : members.length === 0 ? (
                          <p className={styles.emptySmall}>{t("Không có thành viên.", "No members.")}</p>
                        ) : (
                          members.map((member) => {
                            const name = member.username || t("Thành viên", "Member");
                            const isSelf = member.userId === currentUserId;
                            return (
                              <div key={member.id || member.userId} className={styles.memberRow}>
                                <span className={styles.userAvatar} aria-hidden="true">
                                  {(name.trim().charAt(0) || "U").toUpperCase()}
                                </span>
                                <span className={styles.memberInfo}>
                                  <strong>{name}{isSelf ? ` (${t("bạn", "you")})` : ""}</strong>
                                  {member.role && (
                                    <span>{member.role === "owner" ? t("Trưởng nhóm", "Owner") : t("Thành viên", "Member")}</span>
                                  )}
                                </span>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    className={styles.dmBtn}
                                    disabled={isOpeningDirect}
                                    onClick={() => void openDirectChat(member.userId, name)}
                                  >
                                    {t("Nhắn riêng", "Message")}
                                  </button>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                  <div className={styles.messages}>
                    {isLoading ? (
                      <p className={styles.empty}>{t("Đang tải tin nhắn…", "Loading messages…")}</p>
                    ) : messages.length === 0 ? (
                      <p className={styles.empty}>{t("Hãy bắt đầu cuộc trò chuyện.", "Start the conversation.")}</p>
                    ) : (
                      (() => {
                        const lastMessage = messages[messages.length - 1];
                        const lastSeenLabel = lastMessage?.readBy
                          ? formatSeenLabel(lastMessage.readBy, lastMessage.senderId, currentUserId)
                          : null;

                        return messages.map((message, index) => {
                          const isOwnMessage = message.senderId === currentUserId;
                          const prevMessage = index > 0 ? messages[index - 1] : undefined;
                          const showSenderName =
                            !isOwnMessage &&
                            !isDirectRoom(selectedRoom) &&
                            prevMessage?.senderId !== message.senderId;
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
                                  {showSenderName && (
                                    <button
                                      type="button"
                                      className={styles.senderName}
                                      onClick={(event) =>
                                        openDirectMenu(
                                          event,
                                          message.senderId,
                                          message.senderName || t("Thành viên nhóm", "Group member")
                                        )
                                      }
                                      onContextMenu={(event) =>
                                        openDirectMenu(
                                          event,
                                          message.senderId,
                                          message.senderName || t("Thành viên nhóm", "Group member")
                                        )
                                      }
                                      title={t("Nhắn riêng", "Message privately")}
                                    >
                                      {message.senderName || "Thành viên nhóm"}
                                    </button>
                                  )}
                                  {message.attachments && message.attachments.length > 0 && (
                                    <div className={styles.attachmentList}>
                                      {message.attachments.map((att) => {
                                        if (att.isImage) {
                                          return (
                                            <button
                                              key={att.id}
                                              type="button"
                                              className={styles.imageAttachmentBtn}
                                              onClick={() => setPreviewImage(att)}
                                              title={att.originalName}
                                            >
                                              <img
                                                src={att.url}
                                                alt={att.originalName}
                                                className={styles.imageAttachment}
                                                loading="lazy"
                                              />
                                            </button>
                                          );
                                        }
                                        if (att.isAudio || att.mimeType.startsWith("audio/")) {
                                          return (
                                            <audio
                                              key={att.id}
                                              controls
                                              preload="metadata"
                                              src={att.url}
                                              className={styles.audioPlayer}
                                            />
                                          );
                                        }
                                        const badge = attachmentBadge(att.mimeType, att.originalName);
                                        return (
                                          <a
                                            key={att.id}
                                            href={att.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            download={att.originalName}
                                            className={`${styles.fileAttachment} ${isOwnMessage ? styles.fileAttachmentOwn : ""}`}
                                          >
                                            <span
                                              className={`${styles.fileBadge} ${styles[`fileBadge_${badge.kind}`]}`}
                                            >
                                              {badge.label}
                                            </span>
                                            <span className={styles.fileMeta}>
                                              <strong className={styles.fileName}>{att.originalName}</strong>
                                              <span className={styles.fileSize}>{formatFileSize(att.sizeBytes)}</span>
                                            </span>
                                          </a>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {!(
                                    message.attachments?.length &&
                                    (message.content === "[Hình ảnh]" ||
                                      message.content === "[Tin nhắn thoại]" ||
                                      message.attachments.some((a) => a.originalName === message.content))
                                  ) && <p>{message.content}</p>}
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
                  {mentionQuery !== null && selectedGroupId && members.length > 0 && (
                    <div className={styles.mentionList} role="listbox" aria-label={t("Nhắc tên thành viên", "Mention member")}>
                      {members
                        .filter((m) => m.userId !== currentUserId)
                        .filter((m) => (m.username || "").toLowerCase().includes(mentionQuery))
                        .slice(0, 6)
                        .map((m) => (
                          <button
                            key={m.userId}
                            type="button"
                            className={styles.mentionItem}
                            onClick={() => handleSelectMention(m)}
                          >
                            <span className={styles.mentionAt}>@</span>
                            <strong>{m.username || m.userId}</strong>
                          </button>
                        ))}
                    </div>
                  )}
                  {isRecording ? (
                    <div className={styles.recordingBar}>
                      <span className={styles.recordDot} aria-hidden="true" />
                      <span className={styles.recordTimer}>
                        {String(Math.floor(recordSeconds / 60)).padStart(2, "0")}:
                        {String(recordSeconds % 60).padStart(2, "0")}
                      </span>
                      <span className={styles.recordHint}>{t("Đang ghi âm…", "Recording…")}</span>
                      <button
                        type="button"
                        className={styles.recordCancelBtn}
                        onClick={() => stopVoiceRecording(true)}
                      >
                        {t("Hủy", "Cancel")}
                      </button>
                      <button
                        type="button"
                        className={styles.recordSendBtn}
                        onClick={() => stopVoiceRecording(false)}
                      >
                        {t("Gửi", "Send")}
                      </button>
                    </div>
                  ) : (
                  <form className={styles.composer} onSubmit={handleSend}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className={styles.hiddenFileInput}
                      accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx"
                      onChange={handleFileChange}
                      aria-hidden="true"
                      tabIndex={-1}
                    />
                    <button
                      type="button"
                      className={styles.attachBtn}
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading || isSending}
                      title={t("Gửi ảnh hoặc tệp (PDF, Word, Excel ≤ 25MB)", "Attach image or file (PDF, Word, Excel ≤ 25MB)")}
                      aria-label={t("Đính kèm tệp", "Attach file")}
                    >
                      {isUploading ? (
                        <span className={styles.attachSpinner} aria-hidden="true" />
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                        </svg>
                      )}
                    </button>
                    <button
                      type="button"
                      className={styles.attachBtn}
                      onClick={() => void startVoiceRecording()}
                      disabled={isUploading || isSending}
                      title={t("Ghi âm gửi tin nhắn thoại", "Record voice message")}
                      aria-label={t("Ghi âm", "Record voice")}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" x2="12" y1="19" y2="22" />
                      </svg>
                    </button>
                    <input
                      value={draft}
                      onChange={(event) => handleDraftChange(event.target.value)}
                      onBlur={stopTyping}
                      placeholder={t("Nhập tin nhắn… (gõ @ để nhắc tên)", "Type a message… (type @ to mention)")}
                      maxLength={4000}
                      disabled={isSending || isUploading}
                    />
                    <button type="submit" disabled={!draft.trim() || isSending || isUploading}>
                      {t("Gửi", "Send")}
                    </button>
                  </form>
                  )}
                </>
              ) : (
                <p className={styles.empty}>
                  {activeTab === "direct"
                    ? t("Chọn một cuộc trò chuyện riêng để bắt đầu.", "Select a direct message to start chatting.")
                    : t("Chọn một nhóm để trò chuyện.", "Select a group to start chatting.")}
                </p>
              )}
            </div>
          </div>
          {directMenu && (
            <div
              className={styles.contextMenu}
              style={{
                top: Math.min(directMenu.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 60),
                left: Math.min(directMenu.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 200),
              }}
              role="menu"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                role="menuitem"
                disabled={isOpeningDirect}
                onClick={() => void openDirectChat(directMenu.userId, directMenu.name)}
              >
                {t("Nhắn riêng", "Message")} · {directMenu.name}
              </button>
            </div>
          )}
          {previewImage && (
            <div
              className={styles.lightboxBackdrop}
              role="dialog"
              aria-modal="true"
              aria-label={previewImage.originalName}
              onClick={() => setPreviewImage(null)}
            >
              <div className={styles.lightboxContent} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={styles.lightboxClose}
                  onClick={() => setPreviewImage(null)}
                  aria-label={t("Đóng", "Close")}
                >
                  ×
                </button>
                <img src={previewImage.url} alt={previewImage.originalName} className={styles.lightboxImg} />
                <div className={styles.lightboxFooter}>
                  <span>{previewImage.originalName}</span>
                  <a href={previewImage.url} download={previewImage.originalName}>
                    {t("Tải về", "Download")}
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </aside>
  );
}
