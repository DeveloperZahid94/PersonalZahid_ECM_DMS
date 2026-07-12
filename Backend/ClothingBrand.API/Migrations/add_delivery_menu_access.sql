-- Add delivery-management menu access to all Admin users
-- Run this after creating the delivery tables

INSERT INTO MenuAccess (Id, UserId, MenuKey, HasAccess, CreatedAt, UpdatedAt)
SELECT gen_random_uuid(), u.Id, 'delivery-management', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM Users u
WHERE u.Role = 'Admin'
ON CONFLICT (UserId, MenuKey) DO NOTHING;

-- Also add to SuperAdmin users if they have manual menu entries
INSERT INTO MenuAccess (Id, UserId, MenuKey, HasAccess, CreatedAt, UpdatedAt)
SELECT gen_random_uuid(), u.Id, 'delivery-management', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM Users u
WHERE u.Role = 'SuperAdmin'
ON CONFLICT (UserId, MenuKey) DO NOTHING;
