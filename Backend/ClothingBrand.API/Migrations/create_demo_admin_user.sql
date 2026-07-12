-- ============================================
-- DIAGNOSTIC: Check if admin user exists
-- ============================================
SELECT Id, Email, Role, IsActive FROM Users WHERE LOWER(Email) = 'admin@clothingbrand.com';

-- ============================================
-- OPTION 1: Use the Register API (RECOMMENDED)
-- ============================================
-- POST http://localhost:5000/api/auth/register
-- Body: { "email": "admin@clothingbrand.com", "password": "admin123", "firstName": "Admin", "lastName": "User", "role": "Admin" }

-- ============================================
-- OPTION 2: If user exists but with wrong role, update them
-- ============================================
UPDATE Users
SET Role = 'Admin', IsActive = true, UpdatedAt = CURRENT_TIMESTAMP
WHERE LOWER(Email) = 'admin@clothingbrand.com';

-- ============================================
-- After creating/updating admin, check the ID:
-- ============================================
SELECT Id, Email, Role, IsActive FROM Users WHERE LOWER(Role) = 'admin' AND IsActive = true;

-- ============================================
-- Check menu access records for admin users:
-- ============================================
SELECT u.Id, u.Email, ma.MenuKey, ma.HasAccess
FROM Users u
LEFT JOIN MenuAccess ma ON u.Id = ma.UserId
WHERE LOWER(u.Role) = 'admin' AND u.IsActive = true
ORDER BY u.Email, ma.MenuKey;

-- ============================================
-- If menu access records exist but HasAccess is wrong, verify:
-- ============================================
SELECT ma.UserId, ma.MenuKey, ma.HasAccess, ma.UpdatedAt
FROM MenuAccess ma
JOIN Users u ON ma.UserId = u.Id
WHERE LOWER(u.Role) = 'admin'
ORDER BY ma.UpdatedAt DESC;
