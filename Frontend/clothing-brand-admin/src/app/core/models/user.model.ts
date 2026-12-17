export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  role?: string;
}

export interface AuthResponseDto {
  token: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  phoneNumber?: string;
  mustChangePassword?: boolean;
  isImpersonated?: boolean;
  impersonatedByEmail?: string;
}

export interface RegisterResponse {
  success: boolean;
  data: AuthResponseDto;
  message?: string;
}

export interface LoginResponse {
  success: boolean;
  data: {
    user: UserDto;
    token: string;
  };
  message?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  token: string;
  // Set when the SuperAdmin has reset this user's password. AuthService routes
  // them to /auth/force-change-password before letting them access the app.
  mustChangePassword?: boolean;
  // Set when this session was started via SuperAdmin impersonation. Drives the
  // red banner + "Exit" affordance shown by ImpersonationBannerComponent.
  isImpersonated?: boolean;
  impersonatedByEmail?: string;
}

export enum UserRole {
  Admin = 'Admin',
  Customer = 'Customer',
  SuperAdmin = 'SuperAdmin',
  DeliveryAgent = 'DeliveryAgent'
}

// Admin Management (for SuperAdmin)
export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface CreateAdminDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface UpdateAdminDto {
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  isActive?: boolean;
}

// Super-admin: paginated user listing (admins or customers) shares this shape.
export interface ManagedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  isActive: boolean;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

// Result of POST /superadmin/users/{id}/reset-password. tempPassword is only
// returned in "generate" mode and must be shown to the SuperAdmin exactly once.
export interface ResetUserPasswordResult {
  success: boolean;
  message: string;
  tempPassword?: string;
  requiresChangeOnNextLogin: boolean;
}

// Result of POST /superadmin/users/{id}/impersonate.
export interface ImpersonateResult {
  success: boolean;
  message: string;
  user: AuthResponseDto;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  performedBy: string;
  performedByEmail?: string;
  targetUserId?: string;
  targetEmail?: string;
  targetRole?: string;
  details?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface ChangePasswordRequest {
  userId: string;
  currentPassword: string;
  newPassword: string;
}
