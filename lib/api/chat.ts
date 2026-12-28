import type {
  ChatMessage,
  ChatMessagePage,
  ChatMuteDuration,
  ChatRoom,
  ChatSocketTicket,
} from '@/lib/types/chat';

interface ApiErrorPayload {
  error?: string;
  message?: string | string[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/chat${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
    const message = Array.isArray(payload.message)
      ? payload.message.join(', ')
      : payload.message || payload.error || 'Chat request failed';
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function getChatRooms(): Promise<ChatRoom[]> {
  return request<ChatRoom[]>('/rooms');
}

export function getChatMessages(
  roomId: string,
  cursor?: string,
): Promise<ChatMessagePage> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return request<ChatMessagePage>(`/rooms/${encodeURIComponent(roomId)}/messages${query}`);
}

export function createChatRoom(
  name: string,
  memberIds: string[],
): Promise<ChatRoom> {
  return request<ChatRoom>('/rooms', {
    method: 'POST',
    body: JSON.stringify({ name, memberIds }),
  });
}

export function createDirectRoom(
  targetUserId: string,
  targetUserName: string,
): Promise<ChatRoom> {
  return request<ChatRoom>('/rooms/direct', {
    method: 'POST',
    body: JSON.stringify({ targetUserId, targetUserName }),
  });
}

export function createChatMessage(
  roomId: string,
  content: string,
  mentionUserIds?: string[],
): Promise<ChatMessage> {
  return request<ChatMessage>(`/rooms/${encodeURIComponent(roomId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      content,
      ...(mentionUserIds && mentionUserIds.length > 0 ? { mentionUserIds } : {}),
    }),
  });
}

export function setChatRoomMute(
  roomId: string,
  duration: ChatMuteDuration,
): Promise<{ mutedUntil: string | null }> {
  return request<{ mutedUntil: string | null }>(
    `/rooms/${encodeURIComponent(roomId)}/mute`,
    {
      method: 'POST',
      body: JSON.stringify({ duration }),
    },
  );
}

export async function uploadChatAttachment(
  roomId: string,
  file: File,
  caption?: string,
): Promise<ChatMessage> {
  const form = new FormData();
  form.append('file', file);
  if (caption && caption.trim()) {
    form.append('caption', caption.trim());
  }
  const response = await fetch(
    `/api/chat/rooms/${encodeURIComponent(roomId)}/attachments`,
    {
      method: 'POST',
      body: form,
      cache: 'no-store',
    },
  );
  if (!response.ok) {
    if (response.status === 413) {
      const msg = 'Tệp/hình ảnh quá nặng, vượt quá giới hạn tải lên của máy chủ (tối đa 25 MB).';
      console.error('[ChatUpload] HTTP 413:', msg);
      throw new Error(msg);
    }
    const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
    const message = Array.isArray(payload.message)
      ? payload.message.join(', ')
      : payload.message || payload.error || `Tải tệp lên thất bại (mã lỗi ${response.status}).`;
    console.error('[ChatUpload] Failed:', response.status, message);
    throw new Error(message);
  }
  return response.json() as Promise<ChatMessage>;
}

export function markRoomAsRead(
  roomId: string,
): Promise<{ ok: boolean; markedCount: number }> {
  return request<{ ok: boolean; markedCount: number }>(
    `/rooms/${encodeURIComponent(roomId)}/read`,
    { method: 'POST' },
  );
}

export function getChatSocketTicket(): Promise<ChatSocketTicket> {
  return request<ChatSocketTicket>('/socket-ticket');
}
