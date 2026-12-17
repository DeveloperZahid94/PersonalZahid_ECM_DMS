using ClothingBrand.API.DTO;
using ClothingBrand.API.Middleware;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    [EnableRateLimiting(RateLimits.SignIn)]
    public class AuthController : ApiControllerBase
    {
        private readonly IUser _userService;
        private readonly IEmailService _emailService;
        private readonly UserTokens _tokens;
        private readonly ILogger<AuthController> _logger;

        public AuthController(IUser userService, IEmailService emailService, UserTokens tokens, ILogger<AuthController> logger)
        {
            _userService = userService;
            _emailService = emailService;
            _tokens = tokens;
            _logger = logger;
        }

        /// <summary>
        /// Register a new user
        /// </summary>
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] UserSaveDto registerDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid input data", errors = ModelState });

                // Open to everyone, so it only ever makes customers. Admins are made by the Super Admin.
                registerDto.Role = "Customer";
                _logger.LogInformation("Registering new user: {Email}", registerDto.Email);

                var user = await _userService.RegisterAsync(registerDto);

                if (user == null)
                    return Conflict(new { success = false, message = "User with this email already exists" });

                _logger.LogInformation("User registered successfully: {UserId}", user.UserId);

                return Ok(new
                {
                    success = true,
                    message = "User registered successfully",
                    data = await _tokens.SignAsync(user)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during user registration for email: {Email}", registerDto.Email);
                return await LogErrorAndReturn(ex, "Error during registration");
            }
        }

        /// <summary>
        /// Quick register a customer (for cart/checkout flow)
        /// </summary>
        [HttpPost("register-customer")]
        public async Task<IActionResult> RegisterCustomer([FromBody] CustomerRegisterDto registerDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid input data", errors = ModelState });

                if (string.IsNullOrWhiteSpace(registerDto.Email) ||
                    string.IsNullOrWhiteSpace(registerDto.FirstName) ||
                    string.IsNullOrWhiteSpace(registerDto.LastName) ||
                    string.IsNullOrWhiteSpace(registerDto.Password))
                {
                    return BadRequest(new { success = false, message = "All fields are required" });
                }

                if (registerDto.Password.Length < 6)
                {
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });
                }

                _logger.LogInformation("Quick customer registration for: {Email}", registerDto.Email);

                // Check if user already exists
                var existingUser = await _userService.GetUserByEmailAsync(registerDto.Email);
                if (existingUser != null)
                {
                    return Conflict(new { success = false, message = "User with this email already exists. Please login instead." });
                }

                // Create user with Customer role
                var userSaveDto = new UserSaveDto
                {
                    Email = registerDto.Email,
                    Password = registerDto.Password,
                    FirstName = registerDto.FirstName,
                    LastName = registerDto.LastName,
                    Role = "Customer"
                };

                var user = await _userService.RegisterAsync(userSaveDto);

                if (user == null)
                {
                    return StatusCode(500, new { success = false, message = "Failed to create account. Please try again." });
                }

                _logger.LogInformation("Customer registered successfully: {UserId}", user.UserId);

                return Ok(new
                {
                    success = true,
                    message = "Account created successfully",
                    data = await _tokens.SignAsync(user)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during customer registration for email: {Email}", registerDto.Email);
                return await LogErrorAndReturn(ex, "Error during registration");
            }
        }

        /// <summary>
        /// Login user
        /// </summary>
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] UserLoginDto loginDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid input data", errors = ModelState });

                _logger.LogInformation("User login attempt: {Email}", loginDto.Email);

                var user = await _userService.AuthenticateAsync(loginDto);

                if (user == null)
                {
                    _logger.LogWarning("Failed login attempt for email: {Email}", loginDto.Email);
                    return Unauthorized(new { success = false, message = "Invalid email or password" });
                }

                _logger.LogInformation("User logged in successfully: {UserId}", user.UserId);

                return Ok(new
                {
                    success = true,
                    message = "Login successful",
                    data = await _tokens.SignAsync(user)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during login for email: {Email}", loginDto.Email);
                return await LogErrorAndReturn(ex, "Error during login");
            }
        }

        /// <summary>
        /// Request password reset
        /// </summary>
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto forgotDto)
        {
            try
            {
                if (!ModelState.IsValid || string.IsNullOrWhiteSpace(forgotDto.Email))
                    return BadRequest(new { success = false, message = "Email is required" });

                _logger.LogInformation("Password reset requested for: {Email}", forgotDto.Email);

                var result = await _userService.ForgotPasswordAsync(forgotDto.Email);

                return Ok(new
                {
                    success = result.Success,
                    message = result.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during password reset request for email: {Email}", forgotDto.Email);
                return await LogErrorAndReturn(ex, "Error processing password reset request");
            }
        }

        /// <summary>
        /// Reset password with token
        /// </summary>
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto resetDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid input data" });

                if (string.IsNullOrWhiteSpace(resetDto.Email) ||
                    string.IsNullOrWhiteSpace(resetDto.Token) ||
                    string.IsNullOrWhiteSpace(resetDto.NewPassword))
                {
                    return BadRequest(new { success = false, message = "Email, token, and new password are required" });
                }

                if (resetDto.NewPassword.Length < 6)
                {
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });
                }

                _logger.LogInformation("Password reset attempt for: {Email}", resetDto.Email);

                var result = await _userService.ResetPasswordAsync(resetDto);

                if (!result.Success)
                {
                    _logger.LogWarning("Failed password reset for: {Email} - {Message}", resetDto.Email, result.Message);
                    return BadRequest(new { success = false, message = result.Message });
                }

                _logger.LogInformation("Password reset successful for: {Email}", resetDto.Email);

                return Ok(new
                {
                    success = true,
                    message = result.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during password reset for email: {Email}", resetDto.Email);
                return await LogErrorAndReturn(ex, "Error resetting password");
            }
        }

        /// <summary>
        /// Change password for an authenticated user. Used both for self-service
        /// password changes and to clear the MustChangePassword flag after a
        /// SuperAdmin reset.
        /// </summary>
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            try
            {
                // People change their own password only, whichever id was sent.
                if (Request.CallerId() is not { } callerId)
                    return Unauthorized(new { success = false, message = "Please sign in to continue." });
                dto.UserId = callerId;

                if (
                    string.IsNullOrWhiteSpace(dto.CurrentPassword) ||
                    string.IsNullOrWhiteSpace(dto.NewPassword))
                {
                    return BadRequest(new { success = false, message = "User, current password, and new password are required" });
                }

                var result = await _userService.ChangePasswordAsync(dto);

                if (!result.Success)
                {
                    return BadRequest(new { success = false, message = result.Message });
                }

                _logger.LogInformation("Password changed for user {UserId}", dto.UserId);

                // Tokens from before the change stop working, so this session gets a new one.
                var user = await _userService.GetUserByIdAsync(dto.UserId);
                var signed = await _tokens.SignAsync(new AuthResponseDto { UserId = dto.UserId, Email = user!.Email });
                return Ok(new { success = true, message = result.Message, token = signed.Token });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error changing password for user {UserId}", dto.UserId);
                return await LogErrorAndReturn(ex, "Error changing password");
            }
        }

        /// <summary>
        /// Validate reset token
        /// </summary>
        [HttpGet("validate-reset-token")]
        public async Task<IActionResult> ValidateResetToken([FromQuery] string email, [FromQuery] string token)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(token))
                    return BadRequest(new { success = false, message = "Email and token are required" });

                var isValid = await _userService.ValidateResetTokenAsync(email, token);

                return Ok(new
                {
                    success = true,
                    isValid = isValid
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error validating reset token for email: {Email}", email);
                return await LogErrorAndReturn(ex, "Error validating token");
            }
        }

        /// <summary>
        /// Request OTP for passwordless login
        /// </summary>
        [HttpPost("request-otp")]
        public async Task<IActionResult> RequestOtp([FromBody] OtpRequestDto otpRequest)
        {
            try
            {
                if (!ModelState.IsValid || string.IsNullOrWhiteSpace(otpRequest.Email))
                    return BadRequest(new { success = false, message = "Email is required" });

                _logger.LogInformation("OTP login requested for: {Email}", otpRequest.Email);

                var result = await _userService.RequestOtpLoginAsync(otpRequest.Email);

                return Ok(new
                {
                    success = result.Success,
                    message = result.Message,
                    expiresInMinutes = result.ExpiresInMinutes
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error requesting OTP for email: {Email}", otpRequest.Email);
                return await LogErrorAndReturn(ex, "Error sending OTP");
            }
        }

        /// <summary>
        /// Verify OTP and login user
        /// </summary>
        [HttpPost("verify-otp")]
        public async Task<IActionResult> VerifyOtp([FromBody] OtpVerifyDto otpVerify)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid input data" });

                if (string.IsNullOrWhiteSpace(otpVerify.Email) || string.IsNullOrWhiteSpace(otpVerify.OtpCode))
                    return BadRequest(new { success = false, message = "Email and OTP code are required" });

                _logger.LogInformation("OTP verification attempt for: {Email}", otpVerify.Email);

                var user = await _userService.VerifyOtpAndLoginAsync(otpVerify.Email, otpVerify.OtpCode);

                if (user == null)
                {
                    _logger.LogWarning("Failed OTP verification for: {Email}", otpVerify.Email);
                    return Unauthorized(new { success = false, message = "Invalid or expired OTP code" });
                }

                _logger.LogInformation("OTP login successful for: {UserId}", user.UserId);

                return Ok(new
                {
                    success = true,
                    message = "Login successful",
                    data = await _tokens.SignAsync(user)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error verifying OTP for email: {Email}", otpVerify.Email);
                return await LogErrorAndReturn(ex, "Error verifying OTP");
            }
        }

        /// <summary>
        /// Check if email service is enabled (for OTP login availability)
        /// </summary>
        [HttpGet("email-status")]
        [DisableRateLimiting]
        public async Task<IActionResult> GetEmailStatus()
        {
            try
            {
                var isEnabled = await _emailService.IsEmailServiceEnabledAsync();

                return Ok(new
                {
                    success = true,
                    isEmailEnabled = isEnabled
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking email service status");
                // Default to disabled if there's an error checking
                return Ok(new
                {
                    success = true,
                    isEmailEnabled = false
                });
            }
        }
    }
}
