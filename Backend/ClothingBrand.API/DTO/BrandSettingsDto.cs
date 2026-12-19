namespace ClothingBrand.API.DTO
{
    // Full DTO for SuperAdmin management
    public class BrandSettingsDto
    {
        public Guid Id { get; set; }
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? FaviconUrl { get; set; }

        public string PrimaryColor { get; set; } = string.Empty;
        public string PrimaryDark { get; set; } = string.Empty;
        public string PrimaryLight { get; set; } = string.Empty;
        public string SecondaryColor { get; set; } = string.Empty;
        public string AccentColor { get; set; } = string.Empty;

        public string ButtonPrimaryBg { get; set; } = string.Empty;
        public string ButtonPrimaryText { get; set; } = string.Empty;
        public string ButtonSecondaryBg { get; set; } = string.Empty;
        public string ButtonSecondaryText { get; set; } = string.Empty;

        public string SuccessColor { get; set; } = string.Empty;
        public string DangerColor { get; set; } = string.Empty;
        public string WarningColor { get; set; } = string.Empty;
        public string InfoColor { get; set; } = string.Empty;

        public string SidebarBgColor { get; set; } = string.Empty;
        public string SidebarTextColor { get; set; } = string.Empty;
        public string SidebarHoverColor { get; set; } = string.Empty;
        public string HeaderBgColor { get; set; } = string.Empty;
        public string BodyBgColor { get; set; } = string.Empty;

        public string FontFamily { get; set; } = string.Empty;

        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }

        // Store Information
        public string? StoreAddress { get; set; }
        public string? AboutContent { get; set; }
        public string? ContactContent { get; set; }
        public string? ReturnPolicyContent { get; set; }

        // GST / Tax Configuration
        public string? MerchantState { get; set; }
        public string? Gstin { get; set; }

        // Business Registration
        public string? BusinessRegistrationNumber { get; set; }
        public string? WhatsappNumber { get; set; }

        // Social Media URLs
        public string? FacebookUrl { get; set; }
        public string? InstagramUrl { get; set; }
        public string? YoutubeUrl { get; set; }
        public string? TwitterUrl { get; set; }
        public string? LinkedinUrl { get; set; }
        public string? PinterestUrl { get; set; }

        // Chat
        public int ChatRetentionHours { get; set; } = 24;

        // Session
        public int IdleTimeoutMinutes { get; set; } = 5;

        public bool ShowSocialLogin { get; set; }
        public bool ShowPoweredBy { get; set; }
        public bool EnableDeliveryModule { get; set; }
        public bool EnableLiveChat { get; set; }
        public bool MaintenanceMode { get; set; }
        public string? MaintenanceMessage { get; set; }

        // High-level checkout payment-mode toggles. Drives whether the customer
        // sees the COD / Online payment options at checkout.
        public bool AllowCod { get; set; } = true;
        public bool AllowOnlinePayment { get; set; } = true;
        // When false the promo-code input is hidden at checkout and the apply
        // endpoint refuses every code.
        public bool EnablePromoCodes { get; set; } = false;

        // Product returns policy.
        public bool EnableReturns { get; set; } = false;
        public int ReturnWindowDays { get; set; } = 7;


        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    // Public Store Info DTO (for About/Contact pages - no auth required)
    public class StoreInfoDto
    {
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }
        public string? StoreAddress { get; set; }
        public string? AboutContent { get; set; }
        public string? ContactContent { get; set; }
        public string? ReturnPolicyContent { get; set; }
        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }
        public string? BusinessRegistrationNumber { get; set; }
        public string? WhatsappNumber { get; set; }
        public string? FacebookUrl { get; set; }
        public string? InstagramUrl { get; set; }
        public string? YoutubeUrl { get; set; }
        public string? TwitterUrl { get; set; }
        public string? LinkedinUrl { get; set; }
        public string? PinterestUrl { get; set; }
        public int ChatRetentionHours { get; set; } = 24;
    }

    // Lightweight DTO for public/theme consumption
    public class BrandThemeDto
    {
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? FaviconUrl { get; set; }

        public string PrimaryColor { get; set; } = string.Empty;
        public string PrimaryDark { get; set; } = string.Empty;
        public string PrimaryLight { get; set; } = string.Empty;
        public string SecondaryColor { get; set; } = string.Empty;
        public string AccentColor { get; set; } = string.Empty;

        public string ButtonPrimaryBg { get; set; } = string.Empty;
        public string ButtonPrimaryText { get; set; } = string.Empty;
        public string ButtonSecondaryBg { get; set; } = string.Empty;
        public string ButtonSecondaryText { get; set; } = string.Empty;

        public string SuccessColor { get; set; } = string.Empty;
        public string DangerColor { get; set; } = string.Empty;
        public string WarningColor { get; set; } = string.Empty;
        public string InfoColor { get; set; } = string.Empty;

        public string SidebarBgColor { get; set; } = string.Empty;
        public string SidebarTextColor { get; set; } = string.Empty;
        public string SidebarHoverColor { get; set; } = string.Empty;
        public string HeaderBgColor { get; set; } = string.Empty;
        public string BodyBgColor { get; set; } = string.Empty;

        public string FontFamily { get; set; } = string.Empty;
        public string? CopyrightText { get; set; }

        public bool ShowSocialLogin { get; set; }
        public bool ShowPoweredBy { get; set; }
        public bool EnableDeliveryModule { get; set; }
        public bool EnableLiveChat { get; set; }
        public bool MaintenanceMode { get; set; }
        public string? MaintenanceMessage { get; set; }

        // Exposed publicly so checkout knows which payment options to render.
        public bool AllowCod { get; set; } = true;
        public bool AllowOnlinePayment { get; set; } = true;
        public bool EnablePromoCodes { get; set; } = false;

        // Returns policy - exposed so the storefront can show/hide the
        // "Request Return" action and display the window length.
        public bool EnableReturns { get; set; } = false;
        public int ReturnWindowDays { get; set; } = 7;


        // Exposed publicly so the cart/checkout can compute CGST+SGST vs IGST
        // before the order is placed. GSTIN intentionally not exposed here.
        public string? MerchantState { get; set; }

        // Shipping config - exposed so the checkout can show the flat charge and
        // the "spend X more for free shipping" progress. FreeShippingThreshold
        // of 0 means free shipping is disabled.
        public decimal ShippingCharge { get; set; } = 50m;
        public decimal FreeShippingThreshold { get; set; } = 500m;

        // Idle-session timeout (in minutes). 0 = disabled.
        // Exposed here because BOTH the customer storefront and admin app need it
        // and they both load this endpoint at startup.
        public int IdleTimeoutMinutes { get; set; } = 5;
    }

    // Save DTO for updates
    public class BrandSettingsSaveDto
    {
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? FaviconUrl { get; set; }

        public string PrimaryColor { get; set; } = "#53d22d";
        public string PrimaryDark { get; set; } = "#3fa822";
        public string PrimaryLight { get; set; } = "#7de55e";
        public string SecondaryColor { get; set; } = "#152012";
        public string AccentColor { get; set; } = "#ff9800";

        public string ButtonPrimaryBg { get; set; } = "#53d22d";
        public string ButtonPrimaryText { get; set; } = "#152012";
        public string ButtonSecondaryBg { get; set; } = "#18181b";
        public string ButtonSecondaryText { get; set; } = "#ffffff";

        public string SuccessColor { get; set; } = "#28a745";
        public string DangerColor { get; set; } = "#dc3545";
        public string WarningColor { get; set; } = "#ffc107";
        public string InfoColor { get; set; } = "#17a2b8";

        public string SidebarBgColor { get; set; } = "#1e293b";
        public string SidebarTextColor { get; set; } = "#94a3b8";
        public string SidebarHoverColor { get; set; } = "#334155";
        public string HeaderBgColor { get; set; } = "#ffffff";
        public string BodyBgColor { get; set; } = "#f5f5f5";

        public string FontFamily { get; set; } = "Manrope, Inter, Roboto, sans-serif";

        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }

        // Store Information
        public string? StoreAddress { get; set; }
        public string? AboutContent { get; set; }
        public string? ContactContent { get; set; }
        public string? ReturnPolicyContent { get; set; }

        // GST / Tax Configuration
        public string? MerchantState { get; set; }
        public string? Gstin { get; set; }

        // Business Registration
        public string? BusinessRegistrationNumber { get; set; }
        public string? WhatsappNumber { get; set; }

        // Social Media URLs
        public string? FacebookUrl { get; set; }
        public string? InstagramUrl { get; set; }
        public string? YoutubeUrl { get; set; }
        public string? TwitterUrl { get; set; }
        public string? LinkedinUrl { get; set; }
        public string? PinterestUrl { get; set; }

        // Chat
        public int ChatRetentionHours { get; set; } = 24;

        // Session
        public int IdleTimeoutMinutes { get; set; } = 5;

        public bool ShowSocialLogin { get; set; } = true;
        public bool ShowPoweredBy { get; set; } = true;
        public bool EnableDeliveryModule { get; set; } = false;

        public bool AllowCod { get; set; } = true;
        public bool AllowOnlinePayment { get; set; } = true;
        public bool EnablePromoCodes { get; set; } = false;
        public bool EnableLiveChat { get; set; } = false;
        public bool EnableReturns { get; set; } = false;
        public int ReturnWindowDays { get; set; } = 7;
        public bool MaintenanceMode { get; set; } = false;
        public string? MaintenanceMessage { get; set; }
    }

    // Admin Settings DTO (simplified for regular admins)
    public class AdminSettingsDto
    {
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }
        public string? StoreAddress { get; set; }
        public string? AboutContent { get; set; }
        public string? ContactContent { get; set; }
        public string? ReturnPolicyContent { get; set; }
        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }
        public string? MerchantState { get; set; }
        public string? Gstin { get; set; }
        public string? BusinessRegistrationNumber { get; set; }
        public string? WhatsappNumber { get; set; }
        public string? FacebookUrl { get; set; }
        public string? InstagramUrl { get; set; }
        public string? YoutubeUrl { get; set; }
        public string? TwitterUrl { get; set; }
        public string? LinkedinUrl { get; set; }
        public string? PinterestUrl { get; set; }
        public int ChatRetentionHours { get; set; } = 24;
        public int IdleTimeoutMinutes { get; set; } = 5;

        // Shipping
        public decimal ShippingCharge { get; set; } = 50m;
        public decimal FreeShippingThreshold { get; set; } = 500m;
    }

    public class AdminSettingsSaveDto
    {
        public string BrandName { get; set; } = string.Empty;
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? SupportEmail { get; set; }
        public string? SupportPhone { get; set; }
        public string? StoreAddress { get; set; }
        public string? AboutContent { get; set; }
        public string? ContactContent { get; set; }
        public string? ReturnPolicyContent { get; set; }
        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }
        public string? MerchantState { get; set; }
        public string? Gstin { get; set; }
        public string? BusinessRegistrationNumber { get; set; }
        public string? WhatsappNumber { get; set; }
        public string? FacebookUrl { get; set; }
        public string? InstagramUrl { get; set; }
        public string? YoutubeUrl { get; set; }
        public string? TwitterUrl { get; set; }
        public string? LinkedinUrl { get; set; }
        public string? PinterestUrl { get; set; }
        public int ChatRetentionHours { get; set; } = 24;
        public int IdleTimeoutMinutes { get; set; } = 5;

        // Shipping
        public decimal ShippingCharge { get; set; } = 50m;
        public decimal FreeShippingThreshold { get; set; } = 500m;
    }

    // SuperAdmin Login DTOs
    public class SuperAdminLoginDto
    {
        public string Password { get; set; } = string.Empty;
    }

    public class SuperAdminLoginResponseDto
    {
        public bool Success { get; set; }
        public string? Message { get; set; }
        public string? AccessToken { get; set; }
        public DateTime? ExpiresAt { get; set; }
    }

    public class SuperAdminChangePasswordDto
    {
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    // Database Query DTOs
    public class DatabaseQueryRequestDto
    {
        public string Query { get; set; } = string.Empty;
    }

    public class DatabaseQueryResponseDto
    {
        public bool Success { get; set; }
        public string? Message { get; set; }
        public string QueryType { get; set; } = string.Empty;
        public List<string> Columns { get; set; } = new();
        public List<Dictionary<string, object?>> Rows { get; set; } = new();
        public int RowsAffected { get; set; }
        public long ExecutionTimeMs { get; set; }
    }

    public class DatabaseTableInfoDto
    {
        public string TableName { get; set; } = string.Empty;
        public long RowCount { get; set; }
    }

    // Error Log DTOs
    public class ErrorLogDto
    {
        public Guid Id { get; set; }
        public string ErrorType { get; set; } = string.Empty;
        public string ErrorMessage { get; set; } = string.Empty;
        public string? StackTrace { get; set; }
        public string? Endpoint { get; set; }
        public string? HttpMethod { get; set; }
        public string? RequestPath { get; set; }
        public string? RequestBody { get; set; }
        public string? QueryString { get; set; }
        public Guid? UserId { get; set; }
        public string? Username { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public string? Source { get; set; }
        public string? AdditionalData { get; set; }
        public string Severity { get; set; } = "Error";
        public bool IsResolved { get; set; }
        public string? ResolvedNote { get; set; }
        public string? ResolvedBy { get; set; }
        public DateTime? ResolvedAt { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class ErrorLogCreateDto
    {
        public string ErrorType { get; set; } = string.Empty;
        public string ErrorMessage { get; set; } = string.Empty;
        public string? StackTrace { get; set; }
        public string? Endpoint { get; set; }
        public string? HttpMethod { get; set; }
        public string? RequestPath { get; set; }
        public string? RequestBody { get; set; }
        public string? QueryString { get; set; }
        public Guid? UserId { get; set; }
        public string? Username { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public string? Source { get; set; }
        public Dictionary<string, object>? AdditionalData { get; set; }
        public string Severity { get; set; } = "Error";
    }

    public class ErrorLogResolveDto
    {
        public string? ResolvedNote { get; set; }
    }

    public class ErrorLogFilterDto
    {
        public string? Severity { get; set; }
        public string? ErrorType { get; set; }
        public string? Endpoint { get; set; }
        public bool? IsResolved { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 50;
    }

    public class ErrorLogSummaryDto
    {
        public int TotalErrors { get; set; }
        public int TodayErrors { get; set; }
        public int UnresolvedErrors { get; set; }
        public int CriticalErrors { get; set; }
        public List<ErrorCountByType> ErrorsByType { get; set; } = new();
        public List<ErrorCountByDay> ErrorsByDay { get; set; } = new();
    }

    public class ErrorCountByType
    {
        public string ErrorType { get; set; } = string.Empty;
        public int Count { get; set; }
    }

    public class ErrorCountByDay
    {
        public DateTime Date { get; set; }
        public int Count { get; set; }
    }
}
