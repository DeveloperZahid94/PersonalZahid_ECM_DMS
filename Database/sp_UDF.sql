CREATE OR REPLACE FUNCTION sp_GetProductListing(
    p_category_id UUID DEFAULT NULL,
    p_min_price NUMERIC DEFAULT NULL,
    p_max_price NUMERIC DEFAULT NULL,
    p_search_term VARCHAR DEFAULT NULL,
    p_is_featured BOOLEAN DEFAULT NULL,
    p_sort_by VARCHAR DEFAULT 'created_at',
    p_sort_order VARCHAR DEFAULT 'DESC',
    p_page_number INT DEFAULT 1,
    p_page_size INT DEFAULT 20
)
RETURNS TABLE (
    ProductId UUID,
    ProductName VARCHAR,
    Slug VARCHAR,
    ShortDescription VARCHAR,
    Price NUMERIC,
    CompareAtPrice NUMERIC,
    Stock INT,
    IsFeatured BOOLEAN,
    CategoryName VARCHAR,
    PrimaryImageUrl VARCHAR,
    TotalCount BIGINT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    WITH FP AS (
        SELECT
            p.Id AS ProductId,
            p.Name AS ProductName,
            p.Slug,
            p.ShortDescription,
            p.Price,
            p.CompareAtPrice,
            p.Stock,
            p.IsFeatured,
            c.Name AS CategoryName,
            (SELECT ImageUrl FROM ProductImages pi
             WHERE pi.ProductId = p.Id AND pi.IsPrimary LIMIT 1) AS PrimaryImageUrl,
            COUNT(*) OVER() AS TotalCount,
            ROW_NUMBER() OVER (ORDER BY p.CreatedAt DESC) AS RowNum
        FROM Products p
        JOIN Categories c ON p.CategoryId = c.Id
        WHERE p.IsActive = TRUE
          AND (p_category_id IS NULL OR p.CategoryId = p_category_id)
          AND (p_min_price IS NULL OR p.Price >= p_min_price)
          AND (p_max_price IS NULL OR p.Price <= p_max_price)
          AND (p_is_featured IS NULL OR p.IsFeatured = p_is_featured)
          AND (p_search_term IS NULL OR p.Name ILIKE '%' || p_search_term || '%')
    )
    SELECT ProductId, ProductName, Slug, ShortDescription, Price,
           CompareAtPrice, Stock, IsFeatured,
           CategoryName, PrimaryImageUrl, TotalCount
    FROM FP
    WHERE RowNum BETWEEN ((p_page_number - 1) * p_page_size + 1)
                     AND (p_page_number * p_page_size);
END;
$$;
--
CREATE OR REPLACE FUNCTION sp_CreateOrder(
    p_customer_id UUID,
    p_shipping_address_id UUID,
    p_payment_method VARCHAR,
    p_items JSON,
    p_subtotal NUMERIC,
    p_tax NUMERIC,
    p_shipping_cost NUMERIC,
    p_total_amount NUMERIC
)
RETURNS TABLE (OrderId UUID, OrderNumber VARCHAR)
LANGUAGE plpgsql
AS $$
DECLARE
    v_order_id UUID;
    v_order_number VARCHAR;
    v_item JSON;
BEGIN
    v_order_number := 'ORD' || TO_CHAR(NOW(), 'YYYYMMDD') ||
                      LPAD((RANDOM() * 10000)::INT::TEXT, 4, '0');

    INSERT INTO Orders (
        OrderNumber, CustomerId, ShippingAddressId,
        PaymentMethod, SubTotal, Tax, ShippingCost,
        TotalAmount, Status, PaymentStatus
    )
    VALUES (
        v_order_number, p_customer_id, p_shipping_address_id,
        p_payment_method, p_subtotal, p_tax,
        p_shipping_cost, p_total_amount, 'Pending', 'Pending'
    )
    RETURNING Id INTO v_order_id;

    FOR v_item IN SELECT * FROM json_array_elements(p_items)
    LOOP
        INSERT INTO OrderItems (
            OrderId, ProductId, ProductVariantId,
            ProductName, SKU, Quantity,
            UnitPrice, TotalPrice
        )
        VALUES (
            v_order_id,
            (v_item->>'productId')::UUID,
            NULLIF(v_item->>'productVariantId','')::UUID,
            v_item->>'productName',
            v_item->>'sku',
            (v_item->>'quantity')::INT,
            (v_item->>'unitPrice')::NUMERIC,
            (v_item->>'totalPrice')::NUMERIC
        );

        UPDATE Products
        SET Stock = Stock - (v_item->>'quantity')::INT,
            UpdatedAt = NOW()
        WHERE Id = (v_item->>'productId')::UUID;
    END LOOP;

    RETURN QUERY SELECT v_order_id, v_order_number;
END;
$$;

-- ====================================================================
-- 3. DASHBOARD STATISTICS
-- ====================================================================
CREATE OR REPLACE FUNCTION sp_GetDashboardStats()
RETURNS TABLE (
    TotalOrders BIGINT,
    TotalRevenue NUMERIC,
    PendingOrders BIGINT,
    TotalCustomers BIGINT,
    LowStockProducts BIGINT,
    TodayOrders BIGINT,
    TodayRevenue NUMERIC
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        (SELECT COUNT(*) FROM Orders) AS TotalOrders,
        (SELECT COALESCE(SUM(TotalAmount), 0) FROM Orders WHERE PaymentStatus = 'Paid') AS TotalRevenue,
        (SELECT COUNT(*) FROM Orders WHERE Status = 'Pending') AS PendingOrders,
        (SELECT COUNT(*) FROM Users WHERE Role = 'Customer') AS TotalCustomers,
        (SELECT COUNT(*) FROM Products WHERE Stock <= LowStockThreshold AND IsActive = TRUE) AS LowStockProducts,
        (SELECT COUNT(*) FROM Orders WHERE DATE(OrderDate) = CURRENT_DATE) AS TodayOrders,
        (SELECT COALESCE(SUM(TotalAmount), 0) FROM Orders
         WHERE DATE(OrderDate) = CURRENT_DATE AND PaymentStatus = 'Paid') AS TodayRevenue;
END;
$$;

-- ====================================================================
-- 4. SALES REPORTS
-- ====================================================================

-- Daily Sales Report
CREATE OR REPLACE FUNCTION sp_GetDailySalesReport(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS TABLE (
    OrderDate DATE,
    TotalOrders BIGINT,
    TotalRevenue NUMERIC,
    AvgOrderValue NUMERIC,
    TotalItems BIGINT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        DATE(o.OrderDate) AS OrderDate,
        COUNT(DISTINCT o.Id)::BIGINT AS TotalOrders,
        COALESCE(SUM(o.TotalAmount), 0) AS TotalRevenue,
        COALESCE(AVG(o.TotalAmount), 0) AS AvgOrderValue,
        COALESCE(SUM(oi.Quantity), 0)::BIGINT AS TotalItems
    FROM Orders o
    LEFT JOIN OrderItems oi ON o.Id = oi.OrderId
    WHERE (p_start_date IS NULL OR DATE(o.OrderDate) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(o.OrderDate) <= p_end_date)
      AND o.PaymentStatus = 'Paid'
    GROUP BY DATE(o.OrderDate)
    ORDER BY OrderDate DESC;
END;
$$;

-- Product Sales Report
CREATE OR REPLACE FUNCTION sp_GetProductSalesReport(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS TABLE (
    ProductId UUID,
    ProductName VARCHAR,
    SKU VARCHAR,
    CategoryName VARCHAR,
    TotalQuantitySold BIGINT,
    TotalRevenue NUMERIC,
    AvgPrice NUMERIC,
    CurrentStock INT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.Id AS ProductId,
        p.Name AS ProductName,
        p.SKU,
        c.Name AS CategoryName,
        COALESCE(SUM(oi.Quantity), 0)::BIGINT AS TotalQuantitySold,
        COALESCE(SUM(oi.TotalPrice), 0) AS TotalRevenue,
        COALESCE(AVG(oi.UnitPrice), 0) AS AvgPrice,
        p.Stock AS CurrentStock
    FROM Products p
    LEFT JOIN Categories c ON p.CategoryId = c.Id
    LEFT JOIN OrderItems oi ON p.Id = oi.ProductId
    LEFT JOIN Orders o ON oi.OrderId = o.Id
    WHERE (p_start_date IS NULL OR DATE(o.OrderDate) >= p_start_date)
      AND (p_end_date IS NULL OR DATE(o.OrderDate) <= p_end_date)
      AND (o.PaymentStatus IS NULL OR o.PaymentStatus = 'Paid')
    GROUP BY p.Id, p.Name, p.SKU, c.Name, p.Stock
    ORDER BY TotalRevenue DESC;
END;
$$;

-- ====================================================================
-- 5. CUSTOMER REPORTS
-- ====================================================================

-- Top Customers Report
CREATE OR REPLACE FUNCTION sp_GetTopCustomers(
    p_limit INT DEFAULT 10
)
RETURNS TABLE (
    CustomerId UUID,
    CustomerName VARCHAR,
    Email VARCHAR,
    TotalOrders BIGINT,
    TotalSpent NUMERIC,
    AvgOrderValue NUMERIC,
    LastOrderDate TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        u.Id AS CustomerId,
        (u.FirstName || ' ' || u.LastName) AS CustomerName,
        u.Email,
        COUNT(o.Id)::BIGINT AS TotalOrders,
        COALESCE(SUM(o.TotalAmount), 0) AS TotalSpent,
        COALESCE(AVG(o.TotalAmount), 0) AS AvgOrderValue,
        MAX(o.OrderDate) AS LastOrderDate
    FROM Users u
    LEFT JOIN Orders o ON u.Id = o.CustomerId
    WHERE u.Role = 'Customer'
    GROUP BY u.Id, u.FirstName, u.LastName, u.Email
    ORDER BY TotalSpent DESC
    LIMIT p_limit;
END;
$$;

-- ====================================================================
-- 6. INVENTORY REPORTS
-- ====================================================================

-- Stock Levels Report
CREATE OR REPLACE FUNCTION sp_GetStockLevels()
RETURNS TABLE (
    ProductId UUID,
    ProductName VARCHAR,
    SKU VARCHAR,
    CategoryName VARCHAR,
    CurrentStock INT,
    LowStockThreshold INT,
    StockStatus VARCHAR,
    StockValue NUMERIC
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.Id AS ProductId,
        p.Name AS ProductName,
        p.SKU,
        c.Name AS CategoryName,
        p.Stock AS CurrentStock,
        p.LowStockThreshold,
        CASE
            WHEN p.Stock = 0 THEN 'Out of Stock'
            WHEN p.Stock <= p.LowStockThreshold THEN 'Low Stock'
            ELSE 'In Stock'
        END AS StockStatus,
        (p.Stock * p.Price) AS StockValue
    FROM Products p
    LEFT JOIN Categories c ON p.CategoryId = c.Id
    WHERE p.IsActive = TRUE
    ORDER BY
        CASE
            WHEN p.Stock = 0 THEN 1
            WHEN p.Stock <= p.LowStockThreshold THEN 2
            ELSE 3
        END,
        p.Stock ASC;
END;
$$;

-- ====================================================================
-- 7. REVIEW MANAGEMENT
-- ====================================================================

-- Get Product Average Rating
CREATE OR REPLACE FUNCTION fn_GetProductAverageRating(
    p_product_id UUID
)
RETURNS NUMERIC
LANGUAGE plpgsql
AS $$
DECLARE
    v_avg_rating NUMERIC;
BEGIN
    SELECT COALESCE(AVG(Rating), 0)
    INTO v_avg_rating
    FROM Reviews
    WHERE ProductId = p_product_id
      AND IsApproved = TRUE;

    RETURN ROUND(v_avg_rating, 2);
END;
$$;

-- Get Product Review Count
CREATE OR REPLACE FUNCTION fn_GetProductReviewCount(
    p_product_id UUID
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_count INT;
BEGIN
    SELECT COUNT(*)
    INTO v_count
    FROM Reviews
    WHERE ProductId = p_product_id
      AND IsApproved = TRUE;

    RETURN v_count;
END;
$$;

-- ====================================================================
-- 8. NOTIFICATION MANAGEMENT
-- ====================================================================

-- Create Notification
CREATE OR REPLACE FUNCTION sp_CreateNotification(
    p_user_id UUID,
    p_title VARCHAR,
    p_message TEXT,
    p_type VARCHAR DEFAULT 'Info',
    p_related_entity_type VARCHAR DEFAULT NULL,
    p_related_entity_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_notification_id UUID;
BEGIN
    INSERT INTO Notifications (
        UserId, Title, Message, Type,
        RelatedEntityType, RelatedEntityId
    )
    VALUES (
        p_user_id, p_title, p_message, p_type,
        p_related_entity_type, p_related_entity_id
    )
    RETURNING Id INTO v_notification_id;

    RETURN v_notification_id;
END;
$$;

-- ====================================================================
-- 9. ORDER STATUS UPDATE WITH NOTIFICATION
-- ====================================================================

-- Update Order Status and Create Notification
CREATE OR REPLACE FUNCTION sp_UpdateOrderStatus(
    p_order_id UUID,
    p_status VARCHAR,
    p_admin_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_customer_id UUID;
    v_order_number VARCHAR;
    v_notification_title VARCHAR;
    v_notification_message TEXT;
BEGIN
    -- Get order details
    SELECT CustomerId, OrderNumber
    INTO v_customer_id, v_order_number
    FROM Orders
    WHERE Id = p_order_id;

    IF v_customer_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Update order status
    UPDATE Orders
    SET Status = p_status,
        Notes = COALESCE(p_admin_notes, Notes),
        UpdatedAt = NOW()
    WHERE Id = p_order_id;

    -- Create notification based on status
    v_notification_title := 'Order ' || p_status;
    v_notification_message := 'Your order #' || v_order_number || ' has been ' || LOWER(p_status) || '.';

    IF p_status = 'Shipped' THEN
        v_notification_message := v_notification_message || ' Your order is on its way!';
    ELSIF p_status = 'Delivered' THEN
        v_notification_message := v_notification_message || ' Thank you for shopping with us!';
    ELSIF p_status = 'Cancelled' THEN
        v_notification_message := v_notification_message || ' If you have any questions, please contact support.';
    END IF;

    -- Insert notification
    INSERT INTO Notifications (
        UserId, Title, Message, Type,
        RelatedEntityType, RelatedEntityId
    )
    VALUES (
        v_customer_id,
        v_notification_title,
        v_notification_message,
        'OrderUpdate',
        'Order',
        p_order_id
    );

    RETURN TRUE;
END;
$$;

-- ====================================================================
-- 10. CART MANAGEMENT
-- ====================================================================

-- Get or Create Cart for User
CREATE OR REPLACE FUNCTION sp_GetOrCreateCart(
    p_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_cart_id UUID;
BEGIN
    -- Try to get existing cart
    SELECT Id INTO v_cart_id
    FROM ShoppingCarts
    WHERE UserId = p_user_id;

    -- If no cart exists, create one
    IF v_cart_id IS NULL THEN
        INSERT INTO ShoppingCarts (UserId)
        VALUES (p_user_id)
        RETURNING Id INTO v_cart_id;
    END IF;

    RETURN v_cart_id;
END;
$$;

-- ====================================================================
-- SUCCESS MESSAGE
-- ====================================================================
DO $$
BEGIN
    RAISE NOTICE 'Stored procedures and functions created successfully!';
    RAISE NOTICE 'Created: Product listing, Order creation, Dashboard stats, Sales reports, Customer reports, Inventory reports, Review functions, Notification functions, Order status updates, Cart management';
END $$;
