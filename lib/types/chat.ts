export interface ReadReceiptUser {
  userId: string;
  userName: string;
  readAt: string;
}

export interface ChatAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
  isAudio?: boolean;
  url: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string | null;
  content: string;
  messageType: string;
  isEdited: boolean;
  editedAt: string | null;
  createdAt: string;
  readBy?: ReadReceiptUser[];
  attachments?: ChatAttachment[];
}

export interface ChatRoom {
  id: string;
  name: string;
  roomType: string;
  groupId: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  lastMessage: Pick<ChatMessage, 'id' | 'content' | 'senderId' | 'senderName' | 'createdAt'> | null;
  unreadCount?: number;
  mutedUntil?: string | null;
  /** Direct (1-1) rooms: the other participant from the viewer's perspective. */
  peerUserId?: string | null;
  peerName?: string | null;
  displayName?: string;
}

export interface ChatMessagePage {
  messages: ChatMessage[];
  nextCursor: string | null;
}

export interface ChatSocketTicket {
  ticket: string;
  expiresAt: string;
}

export interface ChatTypingEvent {
  roomId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export type ChatMuteDuration = '1h' | '8h' | '24h' | 'forever' | 'off';

export interface ChatMessagesReadEvent {
  roomId: string;
  messageIds: string[];
  reader: ReadReceiptUser;
}
