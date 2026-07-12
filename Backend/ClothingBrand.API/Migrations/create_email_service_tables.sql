-- Migration: Create Email Service Tables
-- Date: 2026-02-05
-- Description: Creates EmailServiceSettings, EmailLogs, and EmailTemplates tables for multi-provider email system

-- ============================================
-- Table 1: EmailServiceSettings (single-row pattern)
-- ============================================
CREATE TABLE IF NOT EXISTS EmailServiceSettings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Global Settings
    IsEmailServiceEnabled BOOLEAN NOT NULL DEFAULT false,
    ActiveProvider VARCHAR(50) NOT NULL DEFAULT 'Brevo',

    -- Brevo Provider Settings
    BrevoApiKey VARCHAR(500),
    BrevoSenderEmail VARCHAR(255),
    BrevoSenderName VARCHAR(100),
    BrevoIsConfigured BOOLEAN NOT NULL DEFAULT false,

    -- Resend Provider Settings
    ResendApiKey VARCHAR(500),
    ResendSenderEmail VARCHAR(255),
    ResendSenderName VARCHAR(100),
    ResendIsConfigured BOOLEAN NOT NULL DEFAULT false,

    -- Fallback Settings
    EnableFallback BOOLEAN NOT NULL DEFAULT true,
    FallbackProvider VARCHAR(50),

    -- Rate Limiting
    MaxEmailsPerMinute INT NOT NULL DEFAULT 30,
    MaxEmailsPerHour INT NOT NULL DEFAULT 500,

    -- Audit
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedBy VARCHAR(100)
);

-- Insert default settings if not exists
INSERT INTO EmailServiceSettings (IsEmailServiceEnabled, ActiveProvider, EnableFallback)
SELECT false, 'Brevo', true
WHERE NOT EXISTS (SELECT 1 FROM EmailServiceSettings);

RAISE NOTICE 'EmailServiceSettings table created/verified';

-- ============================================
-- Table 2: EmailLogs
-- ============================================
CREATE TABLE IF NOT EXISTS EmailLogs (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Provider VARCHAR(50) NOT NULL,
    EmailType VARCHAR(50) NOT NULL,
    RecipientEmail VARCHAR(255) NOT NULL,
    Subject VARCHAR(500),
    Status VARCHAR(50) NOT NULL DEFAULT 'Pending',
    ErrorMessage TEXT,
    ProviderMessageId VARCHAR(255),
    RetryCount INT NOT NULL DEFAULT 0,
    SentAt TIMESTAMP,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for EmailLogs
CREATE INDEX IF NOT EXISTS idx_email_logs_recipient ON EmailLogs(RecipientEmail);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON EmailLogs(CreatedAt DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON EmailLogs(Status);
CREATE INDEX IF NOT EXISTS idx_email_logs_type ON EmailLogs(EmailType);

RAISE NOTICE 'EmailLogs table created/verified';

-- ============================================
-- Table 3: EmailTemplates
-- ============================================
CREATE TABLE IF NOT EXISTS EmailTemplates (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    TemplateKey VARCHAR(100) NOT NULL UNIQUE,
    TemplateName VARCHAR(200) NOT NULL,
    Subject VARCHAR(500) NOT NULL,
    HtmlBody TEXT NOT NULL,
    TextBody TEXT,
    IsActive BOOLEAN NOT NULL DEFAULT true,
    Variables TEXT,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

RAISE NOTICE 'EmailTemplates table created/verified';

-- ============================================
-- Insert Default Email Templates
-- ============================================

-- Password Reset Template
INSERT INTO EmailTemplates (TemplateKey, TemplateName, Subject, HtmlBody, TextBody, Variables)
VALUES (
    'password_reset',
    'Password Reset',
    'Reset Your Password - {{brandName}}',
    '<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;">
    <div style="background: linear-gradient(135deg, {{primaryColor}} 0%, {{primaryDark}} 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">{{brandName}}</h1>
    </div>
    <div style="padding: 40px 30px; background: white;">
        <h2 style="color: #333; margin-top: 0;">Password Reset Request</h2>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Hello {{userName}},</p>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">You requested to reset your password. Use the verification code below:</p>
        <div style="background: #f8f9fa; border: 2px dashed {{primaryColor}}; padding: 25px; text-align: center; margin: 30px 0; border-radius: 8px;">
            <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: {{primaryColor}};">{{resetCode}}</span>
        </div>
        <p style="color: #666; font-size: 14px; line-height: 1.6;">This code will expire in <strong>{{expiryMinutes}} minutes</strong>.</p>
        <p style="color: #999; font-size: 14px; line-height: 1.6;">If you did not request this password reset, please ignore this email or contact support if you have concerns.</p>
    </div>
    <div style="padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">{{copyrightText}}</p>
        <p style="color: #999; font-size: 12px; margin: 5px 0 0 0;">This is an automated message, please do not reply.</p>
    </div>
</body>
</html>',
    'Hello {{userName}},

You requested to reset your password. Use this verification code: {{resetCode}}

This code will expire in {{expiryMinutes}} minutes.

If you did not request this, please ignore this email.

{{copyrightText}}',
    '["userName", "resetCode", "expiryMinutes", "brandName", "primaryColor", "primaryDark", "copyrightText"]'
)
ON CONFLICT (TemplateKey) DO NOTHING;

-- OTP Login Template
INSERT INTO EmailTemplates (TemplateKey, TemplateName, Subject, HtmlBody, TextBody, Variables)
VALUES (
    'otp_login',
    'OTP Login Code',
    'Your Login Code - {{brandName}}',
    '<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;">
    <div style="background: linear-gradient(135deg, {{primaryColor}} 0%, {{primaryDark}} 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">{{brandName}}</h1>
    </div>
    <div style="padding: 40px 30px; background: white;">
        <h2 style="color: #333; margin-top: 0;">Login Verification Code</h2>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Hello,</p>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Your one-time login verification code is:</p>
        <div style="background: #f8f9fa; border: 2px dashed {{primaryColor}}; padding: 25px; text-align: center; margin: 30px 0; border-radius: 8px;">
            <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: {{primaryColor}};">{{otpCode}}</span>
        </div>
        <p style="color: #666; font-size: 14px; line-height: 1.6;">This code will expire in <strong>{{expiryMinutes}} minutes</strong>.</p>
        <p style="color: #999; font-size: 14px; line-height: 1.6;">If you did not request this code, please secure your account immediately by changing your password.</p>
    </div>
    <div style="padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">{{copyrightText}}</p>
        <p style="color: #999; font-size: 12px; margin: 5px 0 0 0;">This is an automated message, please do not reply.</p>
    </div>
</body>
</html>',
    'Hello,

Your one-time login code is: {{otpCode}}

This code will expire in {{expiryMinutes}} minutes.

If you did not request this code, please secure your account.

{{copyrightText}}',
    '["otpCode", "expiryMinutes", "brandName", "primaryColor", "primaryDark", "copyrightText"]'
)
ON CONFLICT (TemplateKey) DO NOTHING;

-- Welcome Email Template
INSERT INTO EmailTemplates (TemplateKey, TemplateName, Subject, HtmlBody, TextBody, Variables)
VALUES (
    'welcome',
    'Welcome Email',
    'Welcome to {{brandName}}!',
    '<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;">
    <div style="background: linear-gradient(135deg, {{primaryColor}} 0%, {{primaryDark}} 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">{{brandName}}</h1>
    </div>
    <div style="padding: 40px 30px; background: white;">
        <h2 style="color: #333; margin-top: 0;">Welcome, {{userName}}!</h2>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Thank you for creating an account with us. We are excited to have you!</p>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">You can now:</p>
        <ul style="color: #666; font-size: 16px; line-height: 1.8;">
            <li>Browse our latest collection</li>
            <li>Save items to your wishlist</li>
            <li>Track your orders</li>
            <li>Get exclusive member deals</li>
        </ul>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{{shopUrl}}" style="background: {{primaryColor}}; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Start Shopping</a>
        </div>
    </div>
    <div style="padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">{{copyrightText}}</p>
    </div>
</body>
</html>',
    'Welcome {{userName}}!

Thank you for creating an account with {{brandName}}. We are excited to have you!

Start shopping at: {{shopUrl}}

{{copyrightText}}',
    '["userName", "brandName", "primaryColor", "primaryDark", "copyrightText", "shopUrl"]'
)
ON CONFLICT (TemplateKey) DO NOTHING;

-- Order Confirmation Template
INSERT INTO EmailTemplates (TemplateKey, TemplateName, Subject, HtmlBody, TextBody, Variables)
VALUES (
    'order_confirmation',
    'Order Confirmation',
    'Order Confirmed #{{orderId}} - {{brandName}}',
    '<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;">
    <div style="background: linear-gradient(135deg, {{primaryColor}} 0%, {{primaryDark}} 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">{{brandName}}</h1>
    </div>
    <div style="padding: 40px 30px; background: white;">
        <h2 style="color: #333; margin-top: 0;">Order Confirmed!</h2>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Hello {{customerName}},</p>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Thank you for your order! We have received your order and it is being processed.</p>
        <div style="background: #f8f9fa; border: 2px solid {{primaryColor}}; padding: 20px; margin: 25px 0; border-radius: 8px;">
            <p style="margin: 0 0 10px 0; color: #333; font-size: 14px;"><strong>Order ID:</strong></p>
            <p style="margin: 0; font-size: 24px; font-weight: bold; color: {{primaryColor}}; letter-spacing: 2px;">{{orderId}}</p>
        </div>
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #333; margin: 0 0 15px 0; font-size: 16px;">Order Summary</h3>
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Order Date:</strong> {{orderDate}}</p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Total Amount:</strong> {{totalAmount}}</p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Payment Method:</strong> {{paymentMethod}}</p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Shipping Address:</strong> {{shippingAddress}}</p>
        </div>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{{trackOrderUrl}}" style="background: {{primaryColor}}; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Track Your Order</a>
        </div>
        <p style="color: #999; font-size: 14px; line-height: 1.6;">If you have any questions about your order, please contact our support team.</p>
    </div>
    <div style="padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">{{copyrightText}}</p>
        <p style="color: #999; font-size: 12px; margin: 5px 0 0 0;">This is an automated message, please do not reply.</p>
    </div>
</body>
</html>',
    'Hello {{customerName}},

Thank you for your order!

Order ID: {{orderId}}
Order Date: {{orderDate}}
Total Amount: {{totalAmount}}
Payment Method: {{paymentMethod}}
Shipping Address: {{shippingAddress}}

Track your order at: {{trackOrderUrl}}

If you have any questions, please contact our support team.

{{copyrightText}}',
    '["customerName", "orderId", "orderDate", "totalAmount", "paymentMethod", "shippingAddress", "trackOrderUrl", "brandName", "primaryColor", "primaryDark", "copyrightText"]'
)
ON CONFLICT (TemplateKey) DO NOTHING;

-- Order Delivered Template
INSERT INTO EmailTemplates (TemplateKey, TemplateName, Subject, HtmlBody, TextBody, Variables)
VALUES (
    'order_delivered',
    'Order Delivered',
    'Your Order #{{orderId}} Has Been Delivered! - {{brandName}}',
    '<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;">
    <div style="background: linear-gradient(135deg, {{primaryColor}} 0%, {{primaryDark}} 100%); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">{{brandName}}</h1>
    </div>
    <div style="padding: 40px 30px; background: white;">
        <div style="text-align: center; margin-bottom: 30px;">
            <div style="width: 80px; height: 80px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 50%; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center;">
                <span style="font-size: 40px;">✓</span>
            </div>
            <h2 style="color: #333; margin: 0;">Order Delivered!</h2>
        </div>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Hello {{customerName}},</p>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">Great news! Your order has been successfully delivered.</p>
        <div style="background: #f8f9fa; border: 2px solid #10b981; padding: 20px; margin: 25px 0; border-radius: 8px;">
            <p style="margin: 0 0 10px 0; color: #333; font-size: 14px;"><strong>Order ID:</strong></p>
            <p style="margin: 0; font-size: 24px; font-weight: bold; color: #10b981; letter-spacing: 2px;">{{orderId}}</p>
        </div>
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Delivered On:</strong> {{deliveryDate}}</p>
            <p style="color: #666; font-size: 14px; margin: 5px 0;"><strong>Delivery Address:</strong> {{shippingAddress}}</p>
        </div>
        <p style="color: #666; font-size: 16px; line-height: 1.6;">We hope you enjoy your purchase! If you have any questions or concerns about your order, please don''t hesitate to contact us.</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{{shopUrl}}" style="background: {{primaryColor}}; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Continue Shopping</a>
        </div>
        <p style="color: #999; font-size: 14px; line-height: 1.6; text-align: center;">Thank you for shopping with us!</p>
    </div>
    <div style="padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">{{copyrightText}}</p>
        <p style="color: #999; font-size: 12px; margin: 5px 0 0 0;">This is an automated message, please do not reply.</p>
    </div>
</body>
</html>',
    'Hello {{customerName}},

Great news! Your order has been successfully delivered.

Order ID: {{orderId}}
Delivered On: {{deliveryDate}}
Delivery Address: {{shippingAddress}}

We hope you enjoy your purchase! If you have any questions or concerns, please contact us.

Thank you for shopping with us!

{{copyrightText}}',
    '["customerName", "orderId", "deliveryDate", "shippingAddress", "shopUrl", "brandName", "primaryColor", "primaryDark", "copyrightText"]'
)
ON CONFLICT (TemplateKey) DO NOTHING;

RAISE NOTICE 'Default email templates inserted';

-- ============================================
-- Trigger for UpdatedAt
-- ============================================
CREATE OR REPLACE FUNCTION update_email_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_email_settings_updated ON EmailServiceSettings;
CREATE TRIGGER trigger_email_settings_updated
    BEFORE UPDATE ON EmailServiceSettings
    FOR EACH ROW
    EXECUTE FUNCTION update_email_settings_timestamp();

DROP TRIGGER IF EXISTS trigger_email_templates_updated ON EmailTemplates;
CREATE TRIGGER trigger_email_templates_updated
    BEFORE UPDATE ON EmailTemplates
    FOR EACH ROW
    EXECUTE FUNCTION update_email_settings_timestamp();

RAISE NOTICE 'Email service migration completed successfully';
