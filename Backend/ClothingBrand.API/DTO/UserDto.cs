namespace ClothingBrand.API.DTO
{
    public class UserDto
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public string Role { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class UserSaveDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public string Role { get; set; } = "Customer";
    }

    public class UserLoginDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public class AuthResponseDto
    {
        public Guid UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        // True when SuperAdmin reset the password and the user has not yet picked a
        // new one. The frontend redirects to the force-change-password screen.
        public bool MustChangePassword { get; set; }
        // True when this session was started by a SuperAdmin via the impersonate
        // endpoint. Frontend shows a banner and offers an "Exit" action.
        public bool IsImpersonated { get; set; }
        public string? ImpersonatedByEmail { get; set; }
        // Signed proof of who this is; sent back as "Authorization: Bearer ..." on every call.
        public string? Token { get; set; }
    }

    public class CustomerRegisterDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
    }

    public class ForgotPasswordDto
    {
        public string Email { get; set; } = string.Empty;
    }

    public class ResetPasswordDto
    {
        public string Email { get; set; } = string.Empty;
        public string Token { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class PasswordResetResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public string? ResetToken { get; set; }
    }

    // Admin Management DTOs (for SuperAdmin)
    public class AdminUserDto
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? LastLoginAt { get; set; }
    }

    public class CreateAdminDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
    }

    public class UpdateAdminDto
    {
        public string? Email { get; set; }
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? PhoneNumber { get; set; }
        public bool? IsActive { get; set; }
    }

    public class ResetAdminPasswordDto
    {
        public string NewPassword { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request body for SuperAdmin password reset on any user (admin or customer).
    /// If NewPassword is null/empty, the server generates a strong temp password and
    /// returns it ONCE in the response. Either way, MustChangePassword is set on the
    /// user so they're forced to pick a new one on next login.
    /// </summary>
    public class SuperAdminResetUserPasswordDto
    {
        public string? NewPassword { get; set; }
    }

    public class SuperAdminResetPasswordResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        // Only set when the server generated the password. Shown to the SuperAdmin
        // exactly once (reveal-once modal) and not persisted anywhere.
        public string? TempPassword { get; set; }
        public bool RequiresChangeOnNextLogin { get; set; }
    }

    public class ImpersonateResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public AuthResponseDto? User { get; set; }
    }

    // Change-password for an authenticated user (used both for self-service password
    // changes and to clear the MustChangePassword flag after a SuperAdmin reset).
    public class ChangePasswordDto
    {
        public Guid UserId { get; set; }
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class AuditLogDto
    {
        public Guid Id { get; set; }
        public string Action { get; set; } = string.Empty;
        public string PerformedBy { get; set; } = string.Empty;
        public string? PerformedByEmail { get; set; }
        public Guid? TargetUserId { get; set; }
        public string? TargetEmail { get; set; }
        public string? TargetRole { get; set; }
        public string? Details { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    // OTP Login DTOs
    public class OtpRequestDto
    {
        public string Email { get; set; } = string.Empty;
    }

    public class OtpVerifyDto
    {
        public string Email { get; set; } = string.Empty;
        public string OtpCode { get; set; } = string.Empty;
    }

    public class OtpResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public int? ExpiresInMinutes { get; set; }
    }
}
