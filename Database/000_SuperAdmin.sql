-- ====================================================================
-- BRAND SETTINGS & SUPERADMIN CONFIG TABLES
-- For White-Label Configuration
-- ====================================================================
-- ====================================================================
-- BRAND SETTINGS & SUPERADMIN CONFIG TABLES
-- For White-Label Configuration
-- ====================================================================
--http://localhost:4200/super-admin
--SuperAdmin@123
-- Drop existing tables if exists
DROP TABLE IF EXISTS SuperAdminConfig CASCADE;
DROP TABLE IF EXISTS BrandSettings CASCADE;

-- ====================================================================
-- 13. BRAND SETTINGS TABLE - White Label Configuration
-- ====================================================================
CREATE TABLE BrandSettings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Brand Identity
    BrandName VARCHAR(200) NOT NULL DEFAULT 'ARN-ME',
    BrandTagline VARCHAR(500),
    LogoUrl VARCHAR(500),
    FaviconUrl VARCHAR(500),

    -- Theme Colors
    PrimaryColor VARCHAR(7) NOT NULL DEFAULT '#53d22d',
    PrimaryDark VARCHAR(7) NOT NULL DEFAULT '#3fa822',
    PrimaryLight VARCHAR(7) NOT NULL DEFAULT '#7de55e',
    SecondaryColor VARCHAR(7) NOT NULL DEFAULT '#152012',
    AccentColor VARCHAR(7) NOT NULL DEFAULT '#ff9800',

    -- Button Colors
    ButtonPrimaryBg VARCHAR(7) NOT NULL DEFAULT '#53d22d',
    ButtonPrimaryText VARCHAR(7) NOT NULL DEFAULT '#152012',
    ButtonSecondaryBg VARCHAR(7) NOT NULL DEFAULT '#18181b',
    ButtonSecondaryText VARCHAR(7) NOT NULL DEFAULT '#ffffff',

    -- UI Colors
    SuccessColor VARCHAR(7) DEFAULT '#28a745',
    DangerColor VARCHAR(7) DEFAULT '#dc3545',
    WarningColor VARCHAR(7) DEFAULT '#ffc107',
    InfoColor VARCHAR(7) DEFAULT '#17a2b8',

    -- Layout Colors
    SidebarBgColor VARCHAR(7) DEFAULT '#1e293b',
    SidebarTextColor VARCHAR(7) DEFAULT '#94a3b8',
    SidebarHoverColor VARCHAR(7) DEFAULT '#334155',
    HeaderBgColor VARCHAR(7) DEFAULT '#ffffff',
    BodyBgColor VARCHAR(7) DEFAULT '#f5f5f5',

    -- Typography
    FontFamily VARCHAR(200) DEFAULT 'Manrope, Inter, Roboto, sans-serif',

    -- Footer/Contact
    FooterText VARCHAR(500),
    CopyrightText VARCHAR(200),
    SupportEmail VARCHAR(255),
    SupportPhone VARCHAR(50),

    -- Feature Flags
    ShowSocialLogin BOOLEAN DEFAULT TRUE,
    ShowPoweredBy BOOLEAN DEFAULT TRUE,

    -- Meta
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for BrandSettings
CREATE INDEX idx_brand_settings_active ON BrandSettings(IsActive);

-- Trigger for UpdatedAt
CREATE TRIGGER update_brand_settings_updated_at BEFORE UPDATE ON BrandSettings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ====================================================================
-- 14. SUPERADMIN CONFIG TABLE - Separate from User Auth
-- ====================================================================
CREATE TABLE SuperAdminConfig (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    PasswordHash VARCHAR(500) NOT NULL,
    LastAccessedAt TIMESTAMP,
    FailedAttempts INT DEFAULT 0,
    IsLocked BOOLEAN DEFAULT FALSE,
    LockoutEndTime TIMESTAMP,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger for UpdatedAt
CREATE TRIGGER update_superadmin_config_updated_at BEFORE UPDATE ON SuperAdminConfig
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ====================================================================
-- INSERT DEFAULT DATA
-- ====================================================================

-- Default Brand Settings
INSERT INTO BrandSettings (
    BrandName,
    BrandTagline,
    PrimaryColor,
    SecondaryColor,
    AccentColor,
    FooterText,
    CopyrightText
) VALUES (
    'ARN-ME',
    'The complete admin dashboard for modern clothing brands',
    '#53d22d',
    '#152012',
    '#ff9800',
    'Manage your store with elegance',
    '2024 Arn-Me. All rights reserved.'
);

-- Default SuperAdmin Password: SuperAdmin@123
-- BCrypt hash generated with work factor 11
INSERT INTO SuperAdminConfig (PasswordHash)
VALUES ('$2a$11$K8L9mGqPxV5XyZrN7JhYBeOQW3KcDfLvM2pNhRsVtYuXwZ1aBC2dE');

-- ====================================================================
-- VERIFICATION
-- ====================================================================
SELECT 'BrandSettings table created with ' || COUNT(*) || ' default row(s)' AS status FROM BrandSettings;
SELECT 'SuperAdminConfig table created with ' || COUNT(*) || ' default row(s)' AS status FROM SuperAdminConfig;

-- ====================================================================
-- SUCCESS MESSAGE
-- ====================================================================
DO $$
BEGIN
    RAISE NOTICE 'White-label tables created successfully!';
    RAISE NOTICE 'Tables created: BrandSettings, SuperAdminConfig';
    RAISE NOTICE 'Default SuperAdmin password: SuperAdmin@123';
    RAISE NOTICE 'IMPORTANT: Change the default password after first login!';
END $$;

-- Drop existing tables if exists
DROP TABLE IF EXISTS SuperAdminConfig CASCADE;
DROP TABLE IF EXISTS BrandSettings CASCADE;

-- ====================================================================
-- 13. BRAND SETTINGS TABLE - White Label Configuration
-- ====================================================================
CREATE TABLE BrandSettings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Brand Identity
    BrandName VARCHAR(200) NOT NULL DEFAULT 'ARN-ME',
    BrandTagline VARCHAR(500),
    LogoUrl VARCHAR(500),
    FaviconUrl VARCHAR(500),

    -- Theme Colors
    PrimaryColor VARCHAR(7) NOT NULL DEFAULT '#53d22d',
    PrimaryDark VARCHAR(7) NOT NULL DEFAULT '#3fa822',
    PrimaryLight VARCHAR(7) NOT NULL DEFAULT '#7de55e',
    SecondaryColor VARCHAR(7) NOT NULL DEFAULT '#152012',
    AccentColor VARCHAR(7) NOT NULL DEFAULT '#ff9800',

    -- Button Colors
    ButtonPrimaryBg VARCHAR(7) NOT NULL DEFAULT '#53d22d',
    ButtonPrimaryText VARCHAR(7) NOT NULL DEFAULT '#152012',
    ButtonSecondaryBg VARCHAR(7) NOT NULL DEFAULT '#18181b',
    ButtonSecondaryText VARCHAR(7) NOT NULL DEFAULT '#ffffff',

    -- UI Colors
    SuccessColor VARCHAR(7) DEFAULT '#28a745',
    DangerColor VARCHAR(7) DEFAULT '#dc3545',
    WarningColor VARCHAR(7) DEFAULT '#ffc107',
    InfoColor VARCHAR(7) DEFAULT '#17a2b8',

    -- Layout Colors
    SidebarBgColor VARCHAR(7) DEFAULT '#1e293b',
    SidebarTextColor VARCHAR(7) DEFAULT '#94a3b8',
    SidebarHoverColor VARCHAR(7) DEFAULT '#334155',
    HeaderBgColor VARCHAR(7) DEFAULT '#ffffff',
    BodyBgColor VARCHAR(7) DEFAULT '#f5f5f5',

    -- Typography
    FontFamily VARCHAR(200) DEFAULT 'Manrope, Inter, Roboto, sans-serif',

    -- Footer/Contact
    FooterText VARCHAR(500),
    CopyrightText VARCHAR(200),
    SupportEmail VARCHAR(255),
    SupportPhone VARCHAR(50),

    -- Feature Flags
    ShowSocialLogin BOOLEAN DEFAULT TRUE,
    ShowPoweredBy BOOLEAN DEFAULT TRUE,

    -- Meta
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for BrandSettings
CREATE INDEX idx_brand_settings_active ON BrandSettings(IsActive);

-- Trigger for UpdatedAt
CREATE TRIGGER update_brand_settings_updated_at BEFORE UPDATE ON BrandSettings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ====================================================================
-- 14. SUPERADMIN CONFIG TABLE - Separate from User Auth
-- ====================================================================
CREATE TABLE SuperAdminConfig (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    PasswordHash VARCHAR(500) NOT NULL,
    LastAccessedAt TIMESTAMP,
    FailedAttempts INT DEFAULT 0,
    IsLocked BOOLEAN DEFAULT FALSE,
    LockoutEndTime TIMESTAMP,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger for UpdatedAt
CREATE TRIGGER update_superadmin_config_updated_at BEFORE UPDATE ON SuperAdminConfig
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ====================================================================
-- INSERT DEFAULT DATA
-- ====================================================================

-- Default Brand Settings
INSERT INTO BrandSettings (
    BrandName,
    BrandTagline,
    PrimaryColor,
    SecondaryColor,
    AccentColor,
    FooterText,
    CopyrightText
) VALUES (
    'ARN-ME',
    'The complete admin dashboard for modern clothing brands',
    '#53d22d',
    '#152012',
    '#ff9800',
    'Manage your store with elegance',
    '2024 Arn-Me. All rights reserved.'
);

-- Default SuperAdmin Password: SuperAdmin@123
-- BCrypt hash generated with work factor 11
INSERT INTO SuperAdminConfig (PasswordHash)
VALUES ('$2a$11$K8L9mGqPxV5XyZrN7JhYBeOQW3KcDfLvM2pNhRsVtYuXwZ1aBC2dE');

-- ====================================================================
-- VERIFICATION
-- ====================================================================
SELECT 'BrandSettings table created with ' || COUNT(*) || ' default row(s)' AS status FROM BrandSettings;
SELECT 'SuperAdminConfig table created with ' || COUNT(*) || ' default row(s)' AS status FROM SuperAdminConfig;

-- ====================================================================
-- SUCCESS MESSAGE
-- ====================================================================
DO $$
BEGIN
    RAISE NOTICE 'White-label tables created successfully!';
    RAISE NOTICE 'Tables created: BrandSettings, SuperAdminConfig';
    RAISE NOTICE 'Default SuperAdmin password: SuperAdmin@123';
    RAISE NOTICE 'IMPORTANT: Change the default password after first login!';
END $$;
