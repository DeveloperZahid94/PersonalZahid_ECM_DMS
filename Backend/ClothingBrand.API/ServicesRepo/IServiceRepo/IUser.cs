using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IUser
    {
        Task<IEnumerable<UserDto>> GetAllUsersAsync();
        Task<UserDto?> GetUserByIdAsync(Guid id);
        Task<UserDto?> GetUserByEmailAsync(string email);
        Task<Guid> CreateUserAsync(UserSaveDto user);
        Task<bool> UpdateUserAsync(Guid id, UserSaveDto user);
        Task<bool> DeleteUserAsync(Guid id);
        Task<AuthResponseDto?> AuthenticateAsync(UserLoginDto loginDto);
        Task<AuthResponseDto?> RegisterAsync(UserSaveDto registerDto);
        Task<PasswordResetResponse> ForgotPasswordAsync(string email);
        Task<PasswordResetResponse> ResetPasswordAsync(ResetPasswordDto resetDto);
        Task<bool> ValidateResetTokenAsync(string email, string token);
        Task<PasswordResetResponse> ChangePasswordAsync(ChangePasswordDto dto);

        // OTP Login methods
        Task<OtpResponse> RequestOtpLoginAsync(string email);
        Task<AuthResponseDto?> VerifyOtpAndLoginAsync(string email, string otpCode);
    }
}
