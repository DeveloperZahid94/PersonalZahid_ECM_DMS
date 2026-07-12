// Email Service Settings
export interface EmailServiceSettings {
  id: string;
  isEmailServiceEnabled: boolean;
  activeProvider: EmailProvider;

  // Brevo Settings
  brevoIsConfigured: boolean;
  brevoSenderEmail?: string;
  brevoSenderName?: string;
  brevoHasApiKey: boolean;

  // Resend Settings
  resendIsConfigured: boolean;
  resendSenderEmail?: string;
  resendSenderName?: string;
  resendHasApiKey: boolean;

  // Fallback Settings
  enableFallback: boolean;
  fallbackProvider?: EmailProvider;

  // Rate Limiting
  maxEmailsPerMinute: number;
  maxEmailsPerHour: number;

  updatedAt: string;
}

export interface EmailServiceSettingsSave {
  isEmailServiceEnabled: boolean;
  activeProvider: EmailProvider;

  // Brevo - only update if provided
  brevoApiKey?: string;
  brevoSenderEmail?: string;
  brevoSenderName?: string;

  // Resend
  resendApiKey?: string;
  resendSenderEmail?: string;
  resendSenderName?: string;

  // Fallback
  enableFallback: boolean;
  fallbackProvider?: EmailProvider;

  // Rate Limiting
  maxEmailsPerMinute: number;
  maxEmailsPerHour: number;
}

// Email Templates
export interface EmailTemplate {
  id: string;
  templateKey: string;
  templateName: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
  isActive: boolean;
  variables: string[];
  updatedAt: string;
}

export interface EmailTemplateSave {
  subject: string;
  htmlBody: string;
  textBody?: string;
  isActive: boolean;
}

// Email Logs
export interface EmailLog {
  id: string;
  provider: string;
  emailType: string;
  recipientEmail: string;
  subject?: string;
  status: EmailStatus;
  errorMessage?: string;
  retryCount: number;
  sentAt?: string;
  createdAt: string;
  timeAgo: string;
}

export interface EmailLogFilter {
  provider?: string;
  emailType?: string;
  status?: string;
  recipientEmail?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}

// Test Email
export interface TestEmailRequest {
  recipientEmail: string;
  provider?: EmailProvider;
}

export interface TestEmailResult {
  success: boolean;
  message: string;
  data?: {
    provider: string;
    messageId?: string;
  };
}

// Email Stats
export interface EmailStats {
  last24Hours: {
    total: number;
    sent: number;
    failed: number;
    successRate: number;
  };
  byProvider: {
    brevo: number;
    resend: number;
  };
}

// Types
export type EmailProvider = 'Brevo' | 'Resend';
export type EmailStatus = 'Pending' | 'Sent' | 'Failed';

// API Responses
export interface EmailSettingsResponse {
  success: boolean;
  data: EmailServiceSettings;
  message?: string;
}

export interface EmailTemplatesResponse {
  success: boolean;
  data: EmailTemplate[];
  message?: string;
}

export interface EmailTemplateResponse {
  success: boolean;
  data: EmailTemplate;
  message?: string;
}

export interface EmailLogsResponse {
  success: boolean;
  data: EmailLog[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  message?: string;
}

export interface EmailStatsResponse {
  success: boolean;
  data: EmailStats;
  message?: string;
}

export interface EmailTemplatePreviewResponse {
  success: boolean;
  data: {
    subject: string;
    htmlBody: string;
    variables: string[];
  };
  message?: string;
}
