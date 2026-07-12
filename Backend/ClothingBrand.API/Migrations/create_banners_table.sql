-- Create Banners table for homepage hero section
CREATE TABLE IF NOT EXISTS Banners (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Title VARCHAR(255) NOT NULL,
    Subtitle VARCHAR(255),
    Description TEXT,
    ImageUrl VARCHAR(500) NOT NULL,
    ButtonText VARCHAR(100),
    ButtonLink VARCHAR(255),
    DisplayOrder INT DEFAULT 0,
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create BannerSettings table for carousel configuration
CREATE TABLE IF NOT EXISTS BannerSettings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UseCarousel BOOLEAN DEFAULT FALSE,
    AutoPlayInterval INT DEFAULT 5000,
    ShowIndicators BOOLEAN DEFAULT TRUE,
    ShowArrows BOOLEAN DEFAULT TRUE,
    UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_banners_active ON Banners(IsActive);
CREATE INDEX IF NOT EXISTS idx_banners_order ON Banners(DisplayOrder);

-- Insert default banner settings
INSERT INTO BannerSettings (Id, UseCarousel, AutoPlayInterval, ShowIndicators, ShowArrows, UpdatedAt)
SELECT gen_random_uuid(), FALSE, 5000, TRUE, TRUE, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM BannerSettings);

-- Insert sample banners (optional - remove in production)
INSERT INTO Banners (Id, Title, Subtitle, Description, ImageUrl, ButtonText, ButtonLink, DisplayOrder, IsActive, CreatedAt, UpdatedAt)
VALUES
(
    gen_random_uuid(),
    'The Autumnal Edit',
    'Fall / Winter 2024',
    'Discover timeless silhouettes and essential textures designed for the modern wardrobe.',
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1920&h=1080&fit=crop',
    'Shop Collection',
    '/shop/products',
    1,
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'New Season Essentials',
    'Spring Collection 2025',
    'Fresh styles and vibrant colors to brighten your wardrobe this season.',
    'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1920&h=1080&fit=crop',
    'Explore Now',
    '/shop/featured',
    2,
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'Premium Quality',
    'Crafted for Excellence',
    'Experience the difference of premium materials and expert craftsmanship.',
    'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&h=1080&fit=crop',
    'Learn More',
    '/shop/products',
    3,
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);
