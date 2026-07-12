-- Migration: Add OTP Login Columns to Users Table
-- Date: 2026-02-06
-- Description: Adds OtpCode and OtpExpiry columns to support passwordless OTP login

-- Add OTP columns to Users table
ALTER TABLE Users ADD COLUMN IF NOT EXISTS OtpCode VARCHAR(10);
ALTER TABLE Users ADD COLUMN IF NOT EXISTS OtpExpiry TIMESTAMP;

-- Create index for faster OTP lookups
CREATE INDEX IF NOT EXISTS idx_users_otp ON Users(Email, OtpCode) WHERE OtpCode IS NOT NULL;

RAISE NOTICE 'OTP login columns added to Users table';
