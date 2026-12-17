using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Microsoft.Extensions.Logging;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class UserRepo : IUser
    {
        private readonly DapperContext _context;
        private readonly IEmailService _emailService;
        private readonly CodeAttempts _attempts;
        private readonly ILogger<UserRepo> _logger;

        public UserRepo(DapperContext context, IEmailService emailService, CodeAttempts attempts, ILogger<UserRepo> logger)
        {
            _context = context;
            _emailService = emailService;
            _attempts = attempts;
            _logger = logger;
        }

        public async Task<IEnumerable<UserDto>> GetAllUsersAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Email,
                    FirstName,
                    LastName,
                    PhoneNumber,
                    Role,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Users
                WHERE IsActive = true
                ORDER BY CreatedAt DESC";

            return await connection.QueryAsync<UserDto>(sql);
        }

        public async Task<UserDto?> GetUserByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Email,
                    FirstName,
                    LastName,
                    PhoneNumber,
                    Role,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Users
                WHERE Id = @Id AND IsActive = true";

            return await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new { Id = id });
        }

        public async Task<UserDto?> GetUserByEmailAsync(string email)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Email,
                    FirstName,
                    LastName,
                    PhoneNumber,
                    Role,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Users
                WHERE Email = @Email AND IsActive = true";

            return await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new { Email = email });
        }

        public async Task<Guid> CreateUserAsync(UserSaveDto user)
        {
            using var connection = _context.CreateConnection();

            // Hash password (use BCrypt or similar in production)
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(user.Password);

            var sql = @"
                INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Email, @PasswordHash, @FirstName, @LastName, @PhoneNumber, @Role, @IsActive, @CreatedAt, @UpdatedAt)
                RETURNING Id";

            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                user.Email,
                PasswordHash = passwordHash,
                user.FirstName,
                user.LastName,
                user.PhoneNumber,
                user.Role,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return id;
        }

        public async Task<bool> UpdateUserAsync(Guid id, UserSaveDto user)
        {
            using var connection = _context.CreateConnection();

            var passwordHash = BCrypt.Net.BCrypt.HashPassword(user.Password);

            var sql = @"
                UPDATE Users
                SET Email = @Email,
                    PasswordHash = @PasswordHash,
                    FirstName = @FirstName,
                    LastName = @LastName,
                    PhoneNumber = @PhoneNumber,
                    Role = @Role,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                user.Email,
                PasswordHash = passwordHash,
                user.FirstName,
                user.LastName,
                user.PhoneNumber,
                user.Role,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<bool> DeleteUserAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Users
                SET IsActive = false,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<AuthResponseDto?> AuthenticateAsync(UserLoginDto loginDto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Email,
                    PasswordHash,
                    FirstName,
                    LastName,
                    PhoneNumber,
                    Role,
                    IsActive,
                    MustChangePassword
                FROM Users
                WHERE Email = @Email AND IsActive = true";

            var user = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { Email = loginDto.Email });

            if (user == null)
                return null;

            // Verify password - PostgreSQL returns lowercase column names
            // Check for null PasswordHash (user may have been created without proper password)
            string? passwordHash = user.passwordhash;
            if (string.IsNullOrEmpty(passwordHash) || !BCrypt.Net.BCrypt.Verify(loginDto.Password, passwordHash))
                return null;

            return new AuthResponseDto
            {
                UserId = user.id,
                Email = user.email,
                FirstName = user.firstname,
                LastName = user.lastname,
                PhoneNumber = user.phonenumber,
                Role = user.role,
                MustChangePassword = (bool)(user.mustchangepassword ?? false)
            };
        }

        public async Task<AuthResponseDto?> RegisterAsync(UserSaveDto registerDto)
        {
            using var connection = _context.CreateConnection();

            // Check if user already exists
            var checkSql = "SELECT COUNT(*) FROM Users WHERE Email = @Email";
            var exists = await connection.ExecuteScalarAsync<int>(checkSql, new { Email = registerDto.Email });

            if (exists > 0)
                return null; // User already exists

            // Hash password
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(registerDto.Password);

            var sql = @"
                INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Email, @PasswordHash, @FirstName, @LastName, @PhoneNumber, @Role, @IsActive, @CreatedAt, @UpdatedAt)
                RETURNING Id";

            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                registerDto.Email,
                PasswordHash = passwordHash,
                registerDto.FirstName,
                registerDto.LastName,
                registerDto.PhoneNumber,
                registerDto.Role,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return new AuthResponseDto
            {
                UserId = id,
                Email = registerDto.Email,
                FirstName = registerDto.FirstName,
                LastName = registerDto.LastName,
                PhoneNumber = registerDto.PhoneNumber,
                Role = registerDto.Role
            };
        }

        public async Task<PasswordResetResponse> ForgotPasswordAsync(string email)
        {
            using var connection = _context.CreateConnection();

            // Check if user exists and get their name
            var userSql = "SELECT Id, FirstName, LastName FROM Users WHERE Email = @Email AND IsActive = true";
            var user = await connection.QueryFirstOrDefaultAsync<dynamic>(userSql, new { Email = email });

            if (user == null)
            {
                // Don't reveal if email exists or not for security
                return new PasswordResetResponse
                {
                    Success = true,
                    Message = "If this email exists, a password reset code has been sent."
                };
            }

            // Generate reset token (6 digit code for simplicity)
            var resetToken = CodeAttempts.NewCode();
            var tokenExpiry = DateTime.UtcNow.AddHours(1); // Token valid for 1 hour

            // Store reset token in database
            var updateSql = @"
                UPDATE Users
                SET ResetToken = @ResetToken,
                    ResetTokenExpiry = @ResetTokenExpiry,
                    UpdatedAt = @UpdatedAt
                WHERE Email = @Email";

            await connection.ExecuteAsync(updateSql, new
            {
                Email = email,
                ResetToken = resetToken,
                ResetTokenExpiry = tokenExpiry,
                UpdatedAt = DateTime.UtcNow
            });
            _attempts.Clear("reset", email);

            // Send password reset email
            string userName = $"{user.firstname} {user.lastname}".Trim();
            if (string.IsNullOrEmpty(userName)) userName = "User";

            var emailResult = await _emailService.SendPasswordResetEmailAsync(email, userName, resetToken);

            if (!emailResult.Success)
            {
                _logger.LogWarning("Failed to send password reset email to {Email}: {Error}", email, emailResult.ErrorMessage);
                // Still return success to not reveal if email sending works or not
            }
            else
            {
                _logger.LogInformation("Password reset email sent to {Email} via {Provider}", email, emailResult.Provider);
            }

            return new PasswordResetResponse
            {
                Success = true,
                Message = "If this email exists, a password reset code has been sent to your email."
            };
        }

        public async Task<PasswordResetResponse> ResetPasswordAsync(ResetPasswordDto resetDto)
        {
            using var connection = _context.CreateConnection();

            // Validate token
            var sql = @"
                SELECT Id, ResetToken, ResetTokenExpiry
                FROM Users
                WHERE Email = @Email AND IsActive = true";

            var user = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { Email = resetDto.Email });

            if (user == null)
            {
                return new PasswordResetResponse
                {
                    Success = false,
                    Message = "Invalid email address."
                };
            }

            string? storedToken = user.resettoken;
            DateTime? tokenExpiry = user.resettokenexpiry;

            if (_attempts.Exhausted("reset", resetDto.Email) || string.IsNullOrEmpty(storedToken) || storedToken != resetDto.Token)
            {
                _attempts.Wrong("reset", resetDto.Email);
                return new PasswordResetResponse
                {
                    Success = false,
                    Message = "Invalid or expired reset code."
                };
            }

            if (tokenExpiry == null || tokenExpiry < DateTime.UtcNow)
            {
                return new PasswordResetResponse
                {
                    Success = false,
                    Message = "Reset code has expired. Please request a new one."
                };
            }

            // Update password and clear reset token
            var newPasswordHash = BCrypt.Net.BCrypt.HashPassword(resetDto.NewPassword);

            var updateSql = @"
                UPDATE Users
                SET PasswordHash = @PasswordHash,
                    ResetToken = NULL,
                    ResetTokenExpiry = NULL,
                    MustChangePassword = false,
                    UpdatedAt = @UpdatedAt
                WHERE Email = @Email";

            await connection.ExecuteAsync(updateSql, new
            {
                Email = resetDto.Email,
                PasswordHash = newPasswordHash,
                UpdatedAt = DateTime.UtcNow
            });

            return new PasswordResetResponse
            {
                Success = true,
                Message = "Password has been reset successfully. You can now login with your new password."
            };
        }

        public async Task<bool> ValidateResetTokenAsync(string email, string token)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT COUNT(*) FROM Users
                WHERE Email = @Email
                AND ResetToken = @Token
                AND ResetTokenExpiry > @Now
                AND IsActive = true";

            if (_attempts.Exhausted("reset", email)) return false;

            var count = await connection.ExecuteScalarAsync<int>(sql, new
            {
                Email = email,
                Token = token,
                Now = DateTime.UtcNow
            });

            if (count == 0) _attempts.Wrong("reset", email);
            return count > 0;
        }

        public async Task<PasswordResetResponse> ChangePasswordAsync(ChangePasswordDto dto)
        {
            using var connection = _context.CreateConnection();

            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(
                "SELECT PasswordHash FROM Users WHERE Id = @Id AND IsActive = true",
                new { Id = dto.UserId });

            if (row == null)
            {
                return new PasswordResetResponse { Success = false, Message = "User not found." };
            }

            string? currentHash = row.passwordhash;
            if (string.IsNullOrEmpty(currentHash) ||
                !BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, currentHash))
            {
                return new PasswordResetResponse { Success = false, Message = "Current password is incorrect." };
            }

            if (dto.NewPassword.Length < 6)
            {
                return new PasswordResetResponse { Success = false, Message = "New password must be at least 6 characters." };
            }

            var newHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);

            await connection.ExecuteAsync(@"
                UPDATE Users
                SET PasswordHash = @PasswordHash,
                    MustChangePassword = false,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id",
                new
                {
                    Id = dto.UserId,
                    PasswordHash = newHash,
                    UpdatedAt = DateTime.UtcNow
                });

            return new PasswordResetResponse { Success = true, Message = "Password changed successfully." };
        }

        public async Task<OtpResponse> RequestOtpLoginAsync(string email)
        {
            using var connection = _context.CreateConnection();

            // Check if user exists
            var userSql = "SELECT Id, FirstName, LastName FROM Users WHERE Email = @Email AND IsActive = true";
            var user = await connection.QueryFirstOrDefaultAsync<dynamic>(userSql, new { Email = email });

            if (user == null)
            {
                // Email not registered - don't send OTP
                _logger.LogWarning("OTP requested for non-existent email: {Email}", email);
                return new OtpResponse
                {
                    Success = false,
                    Message = "No account found with this email address. Please register first."
                };
            }

            // Generate 6-digit OTP code
            var otpCode = CodeAttempts.NewCode();
            var otpExpiry = DateTime.UtcNow.AddMinutes(10); // OTP valid for 10 minutes

            // Store OTP in database (using OtpCode and OtpExpiry columns)
            var updateSql = @"
                UPDATE Users
                SET OtpCode = @OtpCode,
                    OtpExpiry = @OtpExpiry,
                    UpdatedAt = @UpdatedAt
                WHERE Email = @Email";

            await connection.ExecuteAsync(updateSql, new
            {
                Email = email,
                OtpCode = otpCode,
                OtpExpiry = otpExpiry,
                UpdatedAt = DateTime.UtcNow
            });
            _attempts.Clear("otp", email);

            // Send OTP email
            var emailResult = await _emailService.SendOtpLoginEmailAsync(email, otpCode);

            if (!emailResult.Success)
            {
                _logger.LogWarning("Failed to send OTP email to {Email}: {Error}", email, emailResult.ErrorMessage);
                return new OtpResponse
                {
                    Success = false,
                    Message = "Failed to send login code. Please try again."
                };
            }

            _logger.LogInformation("OTP email sent to {Email} via {Provider}", email, emailResult.Provider);

            return new OtpResponse
            {
                Success = true,
                Message = "A 6-digit login code has been sent to your email.",
                ExpiresInMinutes = 10
            };
        }

        public async Task<AuthResponseDto?> VerifyOtpAndLoginAsync(string email, string otpCode)
        {
            using var connection = _context.CreateConnection();

            // Verify OTP
            var sql = @"
                SELECT
                    Id,
                    Email,
                    FirstName,
                    LastName,
                    PhoneNumber,
                    Role,
                    OtpCode,
                    OtpExpiry
                FROM Users
                WHERE Email = @Email AND IsActive = true";

            var user = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { Email = email });

            if (user == null)
                return null;

            string? storedOtp = user.otpcode;
            DateTime? otpExpiry = user.otpexpiry;

            // Validate OTP
            if (_attempts.Exhausted("otp", email) || string.IsNullOrEmpty(storedOtp) || storedOtp != otpCode)
            {
                _attempts.Wrong("otp", email);
                _logger.LogWarning("Invalid OTP attempt for {Email}", email);
                return null;
            }

            if (otpExpiry == null || otpExpiry < DateTime.UtcNow)
            {
                _logger.LogWarning("Expired OTP attempt for {Email}", email);
                return null;
            }

            // Clear OTP after successful verification
            var clearSql = @"
                UPDATE Users
                SET OtpCode = NULL,
                    OtpExpiry = NULL,
                    UpdatedAt = @UpdatedAt
                WHERE Email = @Email";

            await connection.ExecuteAsync(clearSql, new
            {
                Email = email,
                UpdatedAt = DateTime.UtcNow
            });

            return new AuthResponseDto
            {
                UserId = user.id,
                Email = user.email,
                FirstName = user.firstname,
                LastName = user.lastname,
                PhoneNumber = user.phonenumber,
                Role = user.role
            };
        }
    }
}
