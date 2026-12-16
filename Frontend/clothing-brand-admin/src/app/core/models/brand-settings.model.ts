export interface BrandTheme {
  brandName: string;
  brandTagline?: string;
  logoUrl?: string;
  faviconUrl?: string;

  primaryColor: string;
  primaryDark: string;
  primaryLight: string;
  secondaryColor: string;
  accentColor: string;

  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  buttonSecondaryText: string;

  successColor: string;
  dangerColor: string;
  warningColor: string;
  infoColor: string;

  sidebarBgColor: string;
  sidebarTextColor: string;
  sidebarHoverColor: string;
  headerBgColor: string;
  bodyBgColor: string;

  fontFamily: string;
  copyrightText?: string;

  showSocialLogin: boolean;
  showPoweredBy: boolean;
  enableDeliveryModule: boolean;

  // High-level checkout payment-mode toggles managed by SuperAdmin. Drives
  // which options the customer sees at checkout. Both default true so removing
  // a gateway doesn't accidentally also disable COD as a fallback.
  allowCod?: boolean;
  allowOnlinePayment?: boolean;
  // Master switch for the promo-code system. When false, the checkout promo
  // input is hidden and the apply endpoint refuses every code.
  enablePromoCodes?: boolean;
  // Master switch for the in-app live support chat widget. When false, the
  // floating chat icon is hidden from customers.
  enableLiveChat?: boolean;
  // Master switch for product returns + the post-delivery window (in days)
  // within which a customer may request a return.
  enableReturns?: boolean;
  returnWindowDays?: number;
  // When true, the public storefront shows a maintenance page (admins bypass).
  maintenanceMode?: boolean;
  maintenanceMessage?: string;

  // Used by cart/checkout to decide CGST+SGST (intra-state) vs IGST (inter-state)
  merchantState?: string;

  // Global shipping config surfaced to the storefront checkout. shippingCharge
  // is the flat fee; freeShippingThreshold is the subtotal at/above which
  // shipping is free (0 = free shipping disabled).
  shippingCharge?: number;
  freeShippingThreshold?: number;

  // Minutes of inactivity before authenticated users see a "still there?" prompt.
  // 0 disables. Exposed publicly so the customer storefront and admin app both
  // pick it up at startup.
  idleTimeoutMinutes?: number;
}

export interface BrandSettings extends BrandTheme {
  id: string;
  footerText?: string;
  supportEmail?: string;
  supportPhone?: string;
  storeAddress?: string;
  aboutContent?: string;
  contactContent?: string;
  returnPolicyContent?: string;
  // Admin-editable fields that ALSO live on this DTO so they round-trip cleanly
  // through the SuperAdmin save endpoint (which writes the whole row).
  merchantState?: string;
  gstin?: string;
  businessRegistrationNumber?: string;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  pinterestUrl?: string;
  chatRetentionHours?: number;
  createdAt: Date;
  updatedAt: Date;
}

// Admin Settings (simplified for regular admins)
export interface AdminSettings {
  brandName: string;
  brandTagline?: string;
  logoUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  storeAddress?: string;
  aboutContent?: string;
  contactContent?: string;
  returnPolicyContent?: string;
  footerText?: string;
  copyrightText?: string;
  merchantState?: string;
  gstin?: string;
  businessRegistrationNumber?: string;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  pinterestUrl?: string;
  chatRetentionHours?: number;
  idleTimeoutMinutes?: number;
  shippingCharge?: number;
  freeShippingThreshold?: number;
}

export interface AdminSettingsSave {
  brandName: string;
  brandTagline?: string;
  logoUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  storeAddress?: string;
  aboutContent?: string;
  contactContent?: string;
  returnPolicyContent?: string;
  footerText?: string;
  copyrightText?: string;
  merchantState?: string;
  gstin?: string;
  businessRegistrationNumber?: string;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  pinterestUrl?: string;
  chatRetentionHours?: number;
  idleTimeoutMinutes?: number;
  shippingCharge?: number;
  freeShippingThreshold?: number;
}

// Public Store Info (for About/Contact pages - no auth required)
export interface StoreInfo {
  brandName: string;
  brandTagline?: string;
  logoUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  storeAddress?: string;
  aboutContent?: string;
  contactContent?: string;
  returnPolicyContent?: string;
  footerText?: string;
  copyrightText?: string;
  businessRegistrationNumber?: string;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  pinterestUrl?: string;
  chatRetentionHours?: number;
}

export interface BrandSettingsSave {
  brandName: string;
  brandTagline?: string;
  logoUrl?: string;
  faviconUrl?: string;

  primaryColor: string;
  primaryDark: string;
  primaryLight: string;
  secondaryColor: string;
  accentColor: string;

  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  buttonSecondaryText: string;

  successColor: string;
  dangerColor: string;
  warningColor: string;
  infoColor: string;

  sidebarBgColor: string;
  sidebarTextColor: string;
  sidebarHoverColor: string;
  headerBgColor: string;
  bodyBgColor: string;

  fontFamily: string;

  footerText?: string;
  copyrightText?: string;
  supportEmail?: string;
  supportPhone?: string;

  // Admin-managed fields included here so the SuperAdmin save endpoint (which
  // writes the entire row in one UPDATE) doesn't blank them out. Round-trip
  // them through the form even though the SuperAdmin UI doesn't expose them.
  storeAddress?: string;
  aboutContent?: string;
  contactContent?: string;
  returnPolicyContent?: string;
  merchantState?: string;
  gstin?: string;
  businessRegistrationNumber?: string;
  whatsappNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  pinterestUrl?: string;
  chatRetentionHours?: number;
  idleTimeoutMinutes?: number;

  showSocialLogin: boolean;
  showPoweredBy: boolean;
  enableDeliveryModule: boolean;
  enableLiveChat?: boolean;
  enableReturns?: boolean;
  returnWindowDays?: number;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
}

export interface SuperAdminLoginRequest {
  password: string;
}

export interface SuperAdminLoginResponse {
  success: boolean;
  message?: string;
  data?: {
    accessToken: string;
    expiresAt: Date;
  };
}

export interface SuperAdminChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// Database Monitor interfaces
export interface DatabaseQueryResponse {
  success: boolean;
  message?: string;
  queryType: string;
  columns: string[];
  rows: Record<string, any>[];
  rowsAffected: number;
  executionTimeMs: number;
}

export interface DatabaseTableInfo {
  tableName: string;
  rowCount: number;
}

// Backup/clone tool — table list entry
export interface DbAdminTable {
  name: string;
  approxRows: number;
  isProtected: boolean;   // core tables can't be dropped via the tool
}

export interface DatabaseHealth {
  databaseSize: string;
  tableCount: number;
  databaseVersion: string;
  activeConnections: number;
  status: string;
  checkedAt: Date;
  error?: string;
}

// Error Log interfaces
export interface ErrorLog {
  id: string;
  errorType: string;
  errorMessage: string;
  stackTrace?: string;
  endpoint?: string;
  httpMethod?: string;
  requestPath?: string;
  requestBody?: string;
  queryString?: string;
  userId?: string;
  username?: string;
  ipAddress?: string;
  userAgent?: string;
  source?: string;
  additionalData?: string;
  severity: string;
  isResolved: boolean;
  resolvedNote?: string;
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
}

export interface ErrorLogSummary {
  totalErrors: number;
  todayErrors: number;
  unresolvedErrors: number;
  criticalErrors: number;
  errorsByType: { errorType: string; count: number }[];
  errorsByDay: { date: Date; count: number }[];
}

export interface ErrorLogFilter {
  severity?: string;
  errorType?: string;
  endpoint?: string;
  isResolved?: boolean;
  fromDate?: Date;
  toDate?: Date;
  page: number;
  pageSize: number;
}

export interface ErrorLogPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export const DEFAULT_BRAND_THEME: BrandTheme = {
  brandName: 'Crimson N Nuts',
  brandTagline: 'Wholesale & Retail Dealers in Dry Fruits, 100% Pure Saffron & Shilajit',
  primaryColor: '#f2ca50',
  primaryDark: '#d4af37',
  primaryLight: '#ffe088',
  secondaryColor: '#5c4033',
  accentColor: '#e6bead',
  buttonPrimaryBg: '#f2ca50',
  buttonPrimaryText: '#3c2f00',
  buttonSecondaryBg: '#1a1918',
  buttonSecondaryText: '#f2ca50',
  successColor: '#7fce8c',
  dangerColor: '#ffb4ab',
  warningColor: '#f2ca50',
  infoColor: '#d0c5af',
  // Admin chrome stays LIGHT — the dark "Gilded Orchard" theme is scoped to the
  // customer storefront (.customer-layout via --go-* tokens). These global layout
  // vars are consumed ONLY by the admin layout, so keep them light here.
  sidebarBgColor: '#1e293b',
  sidebarTextColor: '#94a3b8',
  sidebarHoverColor: '#334155',
  headerBgColor: '#ffffff',
  bodyBgColor: '#f5f5f5',
  fontFamily: 'Hanken Grotesk, Inter, sans-serif',
  showSocialLogin: true,
  showPoweredBy: true,
  enableDeliveryModule: false,
  enableLiveChat: false,
  enableReturns: false,
  returnWindowDays: 7,
  maintenanceMode: false,
  shippingCharge: 50,
  freeShippingThreshold: 500
};
