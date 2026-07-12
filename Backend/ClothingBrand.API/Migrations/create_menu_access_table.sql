-- Create MenuAccess table for storing user-specific menu permissions
CREATE TABLE IF NOT EXISTS MenuAccess (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID NOT NULL REFERENCES Users(Id) ON DELETE CASCADE,
    MenuKey VARCHAR(100) NOT NULL,
    HasAccess BOOLEAN NOT NULL DEFAULT true,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create unique constraint to prevent duplicate entries
CREATE UNIQUE INDEX IF NOT EXISTS idx_menu_access_user_menu ON MenuAccess(UserId, MenuKey);

-- Create index for faster lookups by user
CREATE INDEX IF NOT EXISTS idx_menu_access_user_id ON MenuAccess(UserId);

-- Insert default menu access for existing Admin users (give them all access by default)
-- This can be adjusted later by SuperAdmin
INSERT INTO MenuAccess (UserId, MenuKey, HasAccess, CreatedAt, UpdatedAt)
SELECT u.Id, m.MenuKey, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM Users u
CROSS JOIN (
    VALUES
        ('dashboard'),
        ('categories'),
        ('products'),
        ('orders'),
        ('reviews'),
        ('banners'),
        ('reports'),
        ('notifications'),
        ('users'),
        ('settings')
) AS m(MenuKey)
WHERE u.Role = 'Admin'
ON CONFLICT (UserId, MenuKey) DO NOTHING;
