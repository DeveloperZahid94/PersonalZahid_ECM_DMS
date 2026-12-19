namespace ClothingBrand.API.DomainModels
{
    public class BrandSettings
    {
        public Guid Id { get; set; }

        // Brand Identity
        public string BrandName { get; set; } = "ARN-ME";
        public string? BrandTagline { get; set; }
        public string? LogoUrl { get; set; }
        public string? FaviconUrl { get; set; }

        // Theme Colors
        public string PrimaryColor { get; set; } = "#53d22d";
        public string PrimaryDark { get; set; } = "#3fa822";
        public string PrimaryLight { get; set; } = "#7de55e";
        public string SecondaryColor { get; set; } = "#152012";
        public string AccentColor { get; set; } = "#ff9800";

        // Button Colors
        public string ButtonPrimaryBg { get; set; } = "#53d22d";
        public string ButtonPrimaryText { get; set; } = "#152012";
        public string ButtonSecondaryBg { get; set; } = "#18181b";
        public string ButtonSecondaryText { get; set; } = "#ffffff";

        // UI Colors
        public string SuccessColor { get; set; } = "#28a745";
        public string DangerColor { get; set; } = "#dc3545";
        public string WarningColor { get; set; } = "#ffc107";
        public string InfoColor { get; set; } = "#17a2b8";

        // Layout
        public string SidebarBgColor { get; set; } = "#1e293b";
        public string SidebarTextColor { get; set; } = "#94a3b8";
        public string SidebarHoverColor { get; set; } = "#334155";
        public string HeaderBgColor { get; set; } = "#ffffff";
        public string BodyBgColor { get; set; } = "#f5f5f5";

        // Typography
        public string FontFamily { get; set; } = "Manrope, Inter, Roboto, sans-serif";

        // Footer
        public string? FooterText { get; set; }
        public string? CopyrightText { get; set; }

        // Contact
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

        // Shipping Configuration
        // ShippingCharge = flat fee billed per order. FreeShippingThreshold =
        // subtotal at/above which shipping is free; 0 disables free shipping.
        // Consumed by BOTH the storefront checkout preview and order creation.
        public decimal ShippingCharge { get; set; } = 50m;
        public decimal FreeShippingThreshold { get; set; } = 500m;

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
        // Number of hours of inactivity before a chat conversation is auto-purged.
        // 0 disables auto-purge.
        public int ChatRetentionHours { get; set; } = 24;

        // Session
        // Number of minutes of inactivity before authenticated users see a
        // "still there?" prompt. 0 disables the idle prompt.
        public int IdleTimeoutMinutes { get; set; } = 5;

        // Feature Flags
        public bool ShowSocialLogin { get; set; } = true;
        public bool ShowPoweredBy { get; set; } = true;
        public bool EnableDeliveryModule { get; set; } = false; // Disabled by default for small businesses

        // High-level checkout payment-mode toggles managed by SuperAdmin.
        // Default true so removing a payment gateway doesn't accidentally
        // disable COD as a fallback. Surfaced publicly via /api/brand/theme.
        public bool AllowCod { get; set; } = true;
        public bool AllowOnlinePayment { get; set; } = true;
        public bool EnablePromoCodes { get; set; } = false;

        // Live support chat widget toggle (off by default). Surfaced publicly via /api/brand/theme.
        public bool EnableLiveChat { get; set; } = false;

        // Product returns: master on/off and the number of days after delivery a
        // customer may request a return. Surfaced publicly via /api/brand/theme.
        public bool EnableReturns { get; set; } = false;
        public int ReturnWindowDays { get; set; } = 7;


        // Maintenance mode: when on, the public storefront shows a maintenance page.
        // Surfaced publicly via /api/brand/theme. MaintenanceMessage is optional copy.
        public bool MaintenanceMode { get; set; } = false;
        public string? MaintenanceMessage { get; set; }

        // Meta
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class SuperAdminConfig
    {
        public Guid Id { get; set; }
        public string PasswordHash { get; set; } = string.Empty;
        public DateTime? LastAccessedAt { get; set; }
        public int FailedAttempts { get; set; } = 0;
        public bool IsLocked { get; set; } = false;
        public DateTime? LockoutEndTime { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
