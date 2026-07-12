export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  replyText?: string | null;
  repliedAt?: string | null;
}

export interface ContactMessageSubmit {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export interface ContactMessageList {
  items: ContactMessage[];
  totalCount: number;
  unreadCount: number;
  page: number;
  pageSize: number;
}
