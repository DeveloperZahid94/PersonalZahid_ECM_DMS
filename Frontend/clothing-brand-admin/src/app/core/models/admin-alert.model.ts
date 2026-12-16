export type AdminAlertLevel = 'info' | 'warning' | 'payment';

/** A SuperAdmin-authored message shown to admins as a banner. */
export interface AdminAlert {
  id: string;
  message: string;
  level: AdminAlertLevel;
  actionLabel?: string;
  actionUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAlertSave {
  message: string;
  level: AdminAlertLevel;
  actionLabel?: string;
  actionUrl?: string;
  isActive: boolean;
}

export interface AdminAlertListResponse {
  success: boolean;
  data: AdminAlert[];
  count: number;
}
