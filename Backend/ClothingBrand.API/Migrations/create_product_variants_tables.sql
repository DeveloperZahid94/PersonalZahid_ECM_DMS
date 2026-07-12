-- Create ProductColors table for product color options
CREATE TABLE IF NOT EXISTS ProductColors (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ProductId UUID NOT NULL REFERENCES Products(Id) ON DELETE CASCADE,
    Name VARCHAR(100) NOT NULL,
    ColorCode VARCHAR(20) NOT NULL,
    DisplayOrder INT DEFAULT 0,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create ProductSizes table for product size options
CREATE TABLE IF NOT EXISTS ProductSizes (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ProductId UUID NOT NULL REFERENCES Products(Id) ON DELETE CASCADE,
    Name VARCHAR(50) NOT NULL,
    DisplayOrder INT DEFAULT 0,
    CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_product_colors_product_id ON ProductColors(ProductId);
CREATE INDEX IF NOT EXISTS idx_product_colors_order ON ProductColors(ProductId, DisplayOrder);
CREATE INDEX IF NOT EXISTS idx_product_sizes_product_id ON ProductSizes(ProductId);
CREATE INDEX IF NOT EXISTS idx_product_sizes_order ON ProductSizes(ProductId, DisplayOrder);
