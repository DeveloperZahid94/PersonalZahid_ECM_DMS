export type ChatSenderRole = 'customer' | 'admin';

export interface ChatConversation {
  id: string;
  userId?: string | null;
  guestToken?: string | null;
  displayName?: string | null;
  displayEmail?: string | null;
  isGuest: boolean;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  unreadByCustomer: number;
  unreadByAdmin: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  senderId?: string | null;
  senderName?: string | null;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatConversationWithMessages {
  conversation: ChatConversation;
  messages: ChatMessage[];
}
