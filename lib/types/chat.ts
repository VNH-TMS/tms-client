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
  lastMessage: Pick<ChatMessage, 'id' | 'content' | 'senderId' | 'createdAt'> | null;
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