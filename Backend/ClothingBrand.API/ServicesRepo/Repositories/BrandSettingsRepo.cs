using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class BrandSettingsRepo : IBrandSettings
    {
        private readonly DapperContext _context;
        private readonly IConfiguration _configuration;
        private readonly ILogger<BrandSettingsRepo> _logger;

        public BrandSettingsRepo(DapperContext context, IConfiguration configuration, ILogger<BrandSettingsRepo> logger)
        {
            _context = context;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<BrandThemeDto?> GetActiveThemeAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    BrandName, BrandTagline, LogoUrl, FaviconUrl,
                    PrimaryColor, PrimaryDark, PrimaryLight, SecondaryColor, AccentColor,
                    ButtonPrimaryBg, ButtonPrimaryText, ButtonSecondaryBg, ButtonSecondaryText,
                    SuccessColor, DangerColor, WarningColor, InfoColor,
                    SidebarBgColor, SidebarTextColor, SidebarHoverColor, HeaderBgColor, BodyBgColor,
                    FontFamily, CopyrightText, ShowSocialLogin, ShowPoweredBy, EnableDeliveryModule,
                    AllowCod, AllowOnlinePayment, EnablePromoCodes, EnableLiveChat,
                    EnableReturns, ReturnWindowDays,
                    MaintenanceMode, MaintenanceMessage,
                    MerchantState, IdleTimeoutMinutes,
                    ShippingCharge, FreeShippingThreshold
                FROM BrandSettings
                WHERE IsActive = true
                LIMIT 1";

            var result = await connection.QueryFirstOrDefaultAsync<dynamic>(sql);

            if (result == null)
                return null;

            // Map from PostgreSQL lowercase column names
            return new BrandThemeDto
            {
                BrandName = result.brandname,
                BrandTagline = result.brandtagline,
                LogoUrl = result.logourl,
                FaviconUrl = result.faviconurl,
                PrimaryColor = result.primarycolor,
                PrimaryDark = result.primarydark,
                PrimaryLight = result.primarylight,
                SecondaryColor = result.secondarycolor,
                AccentColor = result.accentcolor,
                ButtonPrimaryBg = result.buttonprimarybg,
                ButtonPrimaryText = result.buttonprimarytext,
                ButtonSecondaryBg = result.buttonsecondarybg,
                ButtonSecondaryText = result.buttonsecondarytext,
                SuccessColor = result.successcolor,
                DangerColor = result.dangercolor,
                WarningColor = result.warningcolor,
                InfoColor = result.infocolor,
                SidebarBgColor = result.sidebarbgcolor,
                SidebarTextColor = result.sidebartextcolor,
                SidebarHoverColor = result.sidebarhovercolor,
                HeaderBgColor = result.headerbgcolor,
                BodyBgColor = result.bodybgcolor,
                FontFamily = result.fontfamily,
                CopyrightText = result.copyrighttext,
                ShowSocialLogin = result.showsociallogin,
                ShowPoweredBy = result.showpoweredby,
                EnableDeliveryModule = result.enabledeliverymodule ?? false,
                AllowCod = result.allowcod ?? true,
                AllowOnlinePayment = result.allowonlinepayment ?? true,
                EnablePromoCodes = result.enablepromocodes ?? false,
                EnableLiveChat = result.enablelivechat ?? false,
                EnableReturns = result.enablereturns ?? false,
                ReturnWindowDays = result.returnwindowdays ?? 7,
                MaintenanceMode = result.maintenancemode ?? false,
                MaintenanceMessage = result.maintenancemessage,
                MerchantState = result.merchantstate,
                IdleTimeoutMinutes = result.idletimeoutminutes ?? 5,
                ShippingCharge = result.shippingcharge ?? 50m,
                FreeShippingThreshold = result.freeshippingthreshold ?? 500m
            };
        }

        public async Task<StoreInfoDto?> GetStoreInfoAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    BrandName, BrandTagline, LogoUrl, SupportEmail, SupportPhone,
                    StoreAddress, AboutContent, ContactContent, ReturnPolicyContent,
                    FooterText, CopyrightText,
                    BusinessRegistrationNumber, WhatsappNumber,
                    FacebookUrl, InstagramUrl, YoutubeUrl, TwitterUrl, LinkedinUrl, PinterestUrl,
                    ChatRetentionHours
                FROM BrandSettings
                WHERE IsActive = true
                LIMIT 1";

            var result = await connection.QueryFirstOrDefaultAsync<dynamic>(sql);

            if (result == null)
                return null;

            return new StoreInfoDto
            {
                BrandName = result.brandname,
                BrandTagline = result.brandtagline,
                LogoUrl = result.logourl,
                SupportEmail = result.supportemail,
                SupportPhone = result.supportphone,
                StoreAddress = result.storeaddress,
                AboutContent = result.aboutcontent,
                ContactContent = result.contactcontent,
                ReturnPolicyContent = result.returnpolicycontent,
                FooterText = result.footertext,
                CopyrightText = result.copyrighttext,
                BusinessRegistrationNumber = result.businessregistrationnumber,
                WhatsappNumber = result.whatsappnumber,
                FacebookUrl = result.facebookurl,
                InstagramUrl = result.instagramurl,
                YoutubeUrl = result.youtubeurl,
                TwitterUrl = result.twitterurl,
                LinkedinUrl = result.linkedinurl,
                PinterestUrl = result.pinteresturl,
                ChatRetentionHours = result.chatretentionhours ?? 24
            };
        }

        public async Task<AdminSettingsDto?> GetAdminSettingsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    BrandName, BrandTagline, LogoUrl, SupportEmail, SupportPhone,
                    StoreAddress, AboutContent, ContactContent, ReturnPolicyContent,
                    FooterText, CopyrightText,
                    MerchantState, Gstin, BusinessRegistrationNumber, WhatsappNumber,
                    FacebookUrl, InstagramUrl, YoutubeUrl, TwitterUrl, LinkedinUrl, PinterestUrl,
                    ChatRetentionHours, IdleTimeoutMinutes,
                    ShippingCharge, FreeShippingThreshold
                FROM BrandSettings
                WHERE IsActive = true
                LIMIT 1";

            var result = await connection.QueryFirstOrDefaultAsync<dynamic>(sql);

            if (result == null)
                return null;

            return new AdminSettingsDto
            {
                BrandName = result.brandname,
                BrandTagline = result.brandtagline,
                LogoUrl = result.logourl,
                SupportEmail = result.supportemail,
                SupportPhone = result.supportphone,
                StoreAddress = result.storeaddress,
                AboutContent = result.aboutcontent,
                ContactContent = result.contactcontent,
                ReturnPolicyContent = result.returnpolicycontent,
                FooterText = result.footertext,
                CopyrightText = result.copyrighttext,
                MerchantState = result.merchantstate,
                Gstin = result.gstin,
                BusinessRegistrationNumber = result.businessregistrationnumber,
                WhatsappNumber = result.whatsappnumber,
                FacebookUrl = result.facebookurl,
                InstagramUrl = result.instagramurl,
                YoutubeUrl = result.youtubeurl,
                TwitterUrl = result.twitterurl,
                LinkedinUrl = result.linkedinurl,
                PinterestUrl = result.pinteresturl,
                ChatRetentionHours = result.chatretentionhours ?? 24,
                IdleTimeoutMinutes = result.idletimeoutminutes ?? 5,
                ShippingCharge = result.shippingcharge ?? 50m,
                FreeShippingThreshold = result.freeshippingthreshold ?? 500m
            };
        }

        public async Task<bool> UpdateAdminSettingsAsync(AdminSettingsSaveDto settings)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE BrandSettings SET
                    BrandName = @BrandName,
                    BrandTagline = @BrandTagline,
                    LogoUrl = @LogoUrl,
                    SupportEmail = @SupportEmail,
                    SupportPhone = @SupportPhone,
                    StoreAddress = @StoreAddress,
                    AboutContent = @AboutContent,
                    ContactContent = @ContactContent,
                    ReturnPolicyContent = @ReturnPolicyContent,
                    FooterText = @FooterText,
                    CopyrightText = @CopyrightText,
                    MerchantState = @MerchantState,
                    Gstin = @Gstin,
                    BusinessRegistrationNumber = @BusinessRegistrationNumber,
                    WhatsappNumber = @WhatsappNumber,
                    FacebookUrl = @FacebookUrl,
                    InstagramUrl = @InstagramUrl,
                    YoutubeUrl = @YoutubeUrl,
                    TwitterUrl = @TwitterUrl,
                    LinkedinUrl = @LinkedinUrl,
                    PinterestUrl = @PinterestUrl,
                    ChatRetentionHours = @ChatRetentionHours,
                    IdleTimeoutMinutes = @IdleTimeoutMinutes,
                    ShippingCharge = @ShippingCharge,
                    FreeShippingThreshold = @FreeShippingThreshold,
                    UpdatedAt = CURRENT_TIMESTAMP
                WHERE IsActive = true";

            var rowsAffected = await connection.ExecuteAsync(sql, settings);
            return rowsAffected > 0;
        }

        public async Task<BrandSettingsDto?> GetBrandSettingsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, BrandName, BrandTagline, LogoUrl, FaviconUrl,
                    PrimaryColor, PrimaryDark, PrimaryLight, SecondaryColor, AccentColor,
                    ButtonPrimaryBg, ButtonPrimaryText, ButtonSecondaryBg, ButtonSecondaryText,
                    SuccessColor, DangerColor, WarningColor, InfoColor,
                    SidebarBgColor, SidebarTextColor, SidebarHoverColor, HeaderBgColor, BodyBgColor,
                    FontFamily, FooterText, CopyrightText, SupportEmail, SupportPhone,
                    StoreAddress, AboutContent, ContactContent, ReturnPolicyContent,
                    MerchantState, Gstin, BusinessRegistrationNumber, WhatsappNumber,
                    FacebookUrl, InstagramUrl, YoutubeUrl, TwitterUrl, LinkedinUrl, PinterestUrl,
                    ChatRetentionHours, IdleTimeoutMinutes,
                    ShowSocialLogin, ShowPoweredBy, EnableDeliveryModule,
                    AllowCod, AllowOnlinePayment, EnablePromoCodes, EnableLiveChat,
                    EnableReturns, ReturnWindowDays,
                    MaintenanceMode, MaintenanceMessage,
                    CreatedAt, UpdatedAt
                FROM BrandSettings
                WHERE IsActive = true
                LIMIT 1";

            var result = await connection.QueryFirstOrDefaultAsync<dynamic>(sql);

            if (result == null)
                return null;

            // Map from PostgreSQL lowercase column names
            return new BrandSettingsDto
            {
                Id = result.id,
                BrandName = result.brandname,
                BrandTagline = result.brandtagline,
                LogoUrl = result.logourl,
                FaviconUrl = result.faviconurl,
                PrimaryColor = result.primarycolor,
                PrimaryDark = result.primarydark,
                PrimaryLight = result.primarylight,
                SecondaryColor = result.secondarycolor,
                AccentColor = result.accentcolor,
                ButtonPrimaryBg = result.buttonprimarybg,
                ButtonPrimaryText = result.buttonprimarytext,
                ButtonSecondaryBg = result.buttonsecondarybg,
                ButtonSecondaryText = result.buttonsecondarytext,
                SuccessColor = result.successcolor,
                DangerColor = result.dangercolor,
                WarningColor = result.warningcolor,
                InfoColor = result.infocolor,
                SidebarBgColor = result.sidebarbgcolor,
                SidebarTextColor = result.sidebartextcolor,
                SidebarHoverColor = result.sidebarhovercolor,
                HeaderBgColor = result.headerbgcolor,
                BodyBgColor = result.bodybgcolor,
                FontFamily = result.fontfamily,
                FooterText = result.footertext,
                CopyrightText = result.copyrighttext,
                SupportEmail = result.supportemail,
                SupportPhone = result.supportphone,
                StoreAddress = result.storeaddress,
                AboutContent = result.aboutcontent,
                ContactContent = result.contactcontent,
                ReturnPolicyContent = result.returnpolicycontent,
                MerchantState = result.merchantstate,
                Gstin = result.gstin,
                BusinessRegistrationNumber = result.businessregistrationnumber,
                WhatsappNumber = result.whatsappnumber,
                FacebookUrl = result.facebookurl,
                InstagramUrl = result.instagramurl,
                YoutubeUrl = result.youtubeurl,
                TwitterUrl = result.twitterurl,
                LinkedinUrl = result.linkedinurl,
                PinterestUrl = result.pinteresturl,
                ChatRetentionHours = result.chatretentionhours ?? 24,
                IdleTimeoutMinutes = result.idletimeoutminutes ?? 5,
                ShowSocialLogin = result.showsociallogin,
                ShowPoweredBy = result.showpoweredby,
                EnableDeliveryModule = result.enabledeliverymodule ?? false,
                AllowCod = result.allowcod ?? true,
                AllowOnlinePayment = result.allowonlinepayment ?? true,
                EnablePromoCodes = result.enablepromocodes ?? false,
                EnableLiveChat = result.enablelivechat ?? false,
                EnableReturns = result.enablereturns ?? false,
                ReturnWindowDays = result.returnwindowdays ?? 7,
                MaintenanceMode = result.maintenancemode ?? false,
                MaintenanceMessage = result.maintenancemessage,
                CreatedAt = result.createdat,
                UpdatedAt = result.updatedat
            };
        }

        public async Task<bool> UpdateBrandSettingsAsync(BrandSettingsSaveDto settings)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE BrandSettings SET
                    BrandName = @BrandName,
                    BrandTagline = @BrandTagline,
                    LogoUrl = @LogoUrl,
                    FaviconUrl = @FaviconUrl,
                    PrimaryColor = @PrimaryColor,
                    PrimaryDark = @PrimaryDark,
                    PrimaryLight = @PrimaryLight,
                    SecondaryColor = @SecondaryColor,
                    AccentColor = @AccentColor,
                    ButtonPrimaryBg = @ButtonPrimaryBg,
                    ButtonPrimaryText = @ButtonPrimaryText,
                    ButtonSecondaryBg = @ButtonSecondaryBg,
                    ButtonSecondaryText = @ButtonSecondaryText,
                    SuccessColor = @SuccessColor,
                    DangerColor = @DangerColor,
                    WarningColor = @WarningColor,
                    InfoColor = @InfoColor,
                    SidebarBgColor = @SidebarBgColor,
                    SidebarTextColor = @SidebarTextColor,
                    SidebarHoverColor = @SidebarHoverColor,
                    HeaderBgColor = @HeaderBgColor,
                    BodyBgColor = @BodyBgColor,
                    FontFamily = @FontFamily,
                    FooterText = @FooterText,
                    CopyrightText = @CopyrightText,
                    SupportEmail = @SupportEmail,
                    SupportPhone = @SupportPhone,
                    StoreAddress = @StoreAddress,
                    AboutContent = @AboutContent,
                    ContactContent = @ContactContent,
                    ReturnPolicyContent = @ReturnPolicyContent,
                    MerchantState = @MerchantState,
                    Gstin = @Gstin,
                    BusinessRegistrationNumber = @BusinessRegistrationNumber,
                    WhatsappNumber = @WhatsappNumber,
                    FacebookUrl = @FacebookUrl,
                    InstagramUrl = @InstagramUrl,
                    YoutubeUrl = @YoutubeUrl,
                    TwitterUrl = @TwitterUrl,
                    LinkedinUrl = @LinkedinUrl,
                    PinterestUrl = @PinterestUrl,
                    ChatRetentionHours = @ChatRetentionHours,
                    IdleTimeoutMinutes = @IdleTimeoutMinutes,
                    ShowSocialLogin = @ShowSocialLogin,
                    ShowPoweredBy = @ShowPoweredBy,
                    EnableDeliveryModule = @EnableDeliveryModule,
                    AllowCod = @AllowCod,
                    AllowOnlinePayment = @AllowOnlinePayment,
                    EnablePromoCodes = @EnablePromoCodes,
                    EnableLiveChat = @EnableLiveChat,
                    EnableReturns = @EnableReturns,
                    ReturnWindowDays = @ReturnWindowDays,
                    MaintenanceMode = @MaintenanceMode,
                    MaintenanceMessage = @MaintenanceMessage,
                    UpdatedAt = CURRENT_TIMESTAMP
                WHERE IsActive = true";

            var rowsAffected = await connection.ExecuteAsync(sql, settings);
            return rowsAffected > 0;
        }

        public async Task<bool> UpdateCheckoutPaymentFlagsAsync(bool allowCod, bool allowOnlinePayment, bool enablePromoCodes)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE BrandSettings
                SET AllowCod = @AllowCod,
                    AllowOnlinePayment = @AllowOnlinePayment,
                    EnablePromoCodes = @EnablePromoCodes,
                    UpdatedAt = CURRENT_TIMESTAMP
                WHERE IsActive = true";

            var rowsAffected = await connection.ExecuteAsync(sql,
                new
                {
                    AllowCod = allowCod,
                    AllowOnlinePayment = allowOnlinePayment,
                    EnablePromoCodes = enablePromoCodes
                });

            return rowsAffected > 0;
        }

        public async Task<SuperAdminLoginResponseDto> AuthenticateSuperAdminAsync(string password)
        {
            using var connection = _context.CreateConnection();

            // Get SuperAdmin config
            var configSql = @"
                SELECT Id, PasswordHash, FailedAttempts, IsLocked, LockoutEndTime
                FROM SuperAdminConfig
                LIMIT 1";

            var config = await connection.QueryFirstOrDefaultAsync<dynamic>(configSql);

            if (config == null)
            {
                _logger.LogWarning("SuperAdmin config not found in database");
                return new SuperAdminLoginResponseDto
                {
                    Success = false,
                    Message = "SuperAdmin not configured"
                };
            }

            // Check if locked
            bool isLocked = config.islocked;
            DateTime? lockoutEndTime = config.lockoutendtime;

            if (isLocked && lockoutEndTime != null && lockoutEndTime > DateTime.UtcNow)
            {
                _logger.LogWarning("SuperAdmin account is locked until {LockoutEndTime}", lockoutEndTime);
                return new SuperAdminLoginResponseDto
                {
                    Success = false,
                    Message = "Account is locked. Try again later."
                };
            }

            // Verify password
            string passwordHash = config.passwordhash;
            bool isValid = BCrypt.Net.BCrypt.Verify(password, passwordHash);

            if (!isValid)
            {
                // Increment failed attempts
                int failedAttempts = (int)config.failedattempts + 1;
                bool shouldLock = failedAttempts >= 5;

                await connection.ExecuteAsync(@"
                    UPDATE SuperAdminConfig SET
                        FailedAttempts = @FailedAttempts,
                        IsLocked = @IsLocked,
                        LockoutEndTime = @LockoutEndTime,
                        UpdatedAt = CURRENT_TIMESTAMP
                    WHERE Id = @Id",
                    new
                    {
                        FailedAttempts = failedAttempts,
                        IsLocked = shouldLock,
                        LockoutEndTime = shouldLock ? DateTime.UtcNow.AddMinutes(30) : (DateTime?)null,
                        Id = (Guid)config.id
                    });

                _logger.LogWarning("SuperAdmin login failed. Attempt {Attempt}/5", failedAttempts);

                return new SuperAdminLoginResponseDto
                {
                    Success = false,
                    Message = shouldLock
                        ? "Too many failed attempts. Account locked for 30 minutes."
                        : "Invalid password"
                };
            }

            // Reset failed attempts and update access time
            await connection.ExecuteAsync(@"
                UPDATE SuperAdminConfig SET
                    FailedAttempts = 0,
                    IsLocked = false,
                    LockoutEndTime = NULL,
                    LastAccessedAt = CURRENT_TIMESTAMP,
                    UpdatedAt = CURRENT_TIMESTAMP
                WHERE Id = @Id",
                new { Id = (Guid)config.id });

            // Generate JWT token
            var token = GenerateSuperAdminToken();
            var expiresAt = DateTime.UtcNow.AddHours(2);

            _logger.LogInformation("SuperAdmin authenticated successfully");

            return new SuperAdminLoginResponseDto
            {
                Success = true,
                Message = "Authentication successful",
                AccessToken = token,
                ExpiresAt = expiresAt
            };
        }

        public async Task<bool> ChangeSuperAdminPasswordAsync(string currentPassword, string newPassword)
        {
            using var connection = _context.CreateConnection();

            var configSql = "SELECT PasswordHash FROM SuperAdminConfig LIMIT 1";
            var currentHash = await connection.QueryFirstOrDefaultAsync<string>(configSql);

            if (currentHash == null || !BCrypt.Net.BCrypt.Verify(currentPassword, currentHash))
            {
                _logger.LogWarning("SuperAdmin password change failed - incorrect current password");
                return false;
            }

            var newHash = BCrypt.Net.BCrypt.HashPassword(newPassword);

            // PasswordPlain is the personal-use recovery column (see
            // add_superadmin_password_plain.sql). Kept in sync so the operator
            // can recover their own password via `SELECT passwordplain ...`.
            await connection.ExecuteAsync(
                "UPDATE SuperAdminConfig SET PasswordHash = @Hash, PasswordPlain = @Plain, UpdatedAt = CURRENT_TIMESTAMP",
                new { Hash = newHash, Plain = newPassword });

            _logger.LogInformation("SuperAdmin password changed successfully");
            return true;
        }

        public Task<bool> ValidateSuperAdminTokenAsync(string token)
        {
            try
            {
                var tokenHandler = new JwtSecurityTokenHandler();
                var secretKey = _configuration["JwtSettings:SecretKey"];

                if (string.IsNullOrEmpty(secretKey))
                {
                    _logger.LogError("JWT SecretKey not configured");
                    return Task.FromResult(false);
                }

                var key = Encoding.UTF8.GetBytes(secretKey);

                tokenHandler.ValidateToken(token, new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(key),
                    ValidateIssuer = true,
                    ValidIssuer = _configuration["JwtSettings:Issuer"],
                    ValidateAudience = true,
                    ValidAudience = _configuration["JwtSettings:Audience"],
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero
                }, out SecurityToken validatedToken);

                var jwtToken = (JwtSecurityToken)validatedToken;
                var role = jwtToken.Claims.FirstOrDefault(x => x.Type == ClaimTypes.Role)?.Value;

                return Task.FromResult(role == "SuperAdmin");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "SuperAdmin token validation failed");
                return Task.FromResult(false);
            }
        }

        private string GenerateSuperAdminToken()
        {
            var secretKey = _configuration["JwtSettings:SecretKey"];
            if (string.IsNullOrEmpty(secretKey))
            {
                throw new InvalidOperationException("JWT SecretKey not configured");
            }

            var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));
            var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new Claim(ClaimTypes.Role, "SuperAdmin"),
                new Claim("access_level", "brand_settings"),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new Claim(JwtRegisteredClaimNames.Iat, DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64)
            };

            var token = new JwtSecurityToken(
                issuer: _configuration["JwtSettings:Issuer"],
                audience: _configuration["JwtSettings:Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddHours(2),
                signingCredentials: credentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}
