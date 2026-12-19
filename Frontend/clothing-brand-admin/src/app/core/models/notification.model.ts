export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  referenceId?: string;
  referenceType?: string;
  isRead: boolean;
  createdAt: Date;
}

export interface NotificationDto {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  referenceId?: string;
  referenceType?: string;
  /** What the server sends: the record the notification is about. */
  relatedEntityType?: string;
  relatedEntityId?: string;
  timeAgo?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationCreateDto {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  referenceId?: string;
  referenceType?: string;
}

export interface NotificationListResponse {
  success: boolean;
  data: NotificationDto[];
  message?: string;
}

export interface NotificationCountResponse {
  success: boolean;
  count?: number;  // Backend returns count at top level
  data?: {
    count: number;
  };
  message?: string;
}

export enum NotificationType {
  OrderCreated = 'OrderCreated',
  OrderStatusUpdated = 'OrderStatusUpdated',
  OrderCancelled = 'OrderCancelled',
  ReviewApproved = 'ReviewApproved',
  ReviewRejected = 'ReviewRejected',
  LowStock = 'LowStock',
  System = 'System'
}
