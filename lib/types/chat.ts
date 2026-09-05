export interface ReadReceiptUser {
  userId: string;
  userName: string;
  readAt: string;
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

export interface ChatMessagesReadEvent {
  roomId: string;
  messageIds: string[];
  reader: ReadReceiptUser;
}
