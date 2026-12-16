-- ====================================================================
-- Sample store for the admin's demo mode. Run by DemoDatabase.cs on the
-- separate "<database>_DEMO" database, right after the schema script and
-- after the current admin has been added. Never run this on a real store.
-- All dates are relative to now, and setseed keeps the numbers repeatable.
-- ====================================================================
SELECT setseed(0.37);

CREATE TABLE DemoInfo (SeededAt TIMESTAMP NOT NULL DEFAULT NOW());

-- ---- Catalogue -----------------------------------------------------
INSERT INTO Categories (Name, Slug, Description, ImageUrl, DisplayOrder, VariantType, pricing_mode, unit_label, option_types)
SELECT n, s, d, current_setting('demo.assets') || i, o, 'weight', 'per_measure', 'kg',
       '[{"name":"Weight","inputType":"measure","presets":["250g","500g","1kg"],"affectsPrice":true}]'
FROM (VALUES
    ('Almonds', 'almonds', 'Whole almonds from California and Kashmir', 'california-almonds.webp', 1),
    ('Cashews', 'cashews', 'Whole and roasted cashews', 'whole-cashews.webp', 2),
    ('Pistachios', 'pistachios', 'Roasted in the shell', 'iranian-pistachios.webp', 3),
    ('Walnuts', 'walnuts', 'Hand-cracked Kashmiri kernels', 'kashmiri-walnuts.webp', 4),
    ('Raisins', 'raisins', 'Sun-dried, no added sugar', 'golden-raisins.webp', 5),
    ('Dates', 'dates', 'Soft, whole dates', 'medjool-dates.webp', 6),
    ('Mixes & Gifts', 'mixes-and-gifts', 'Ready to share', 'gift-box.webp', 7)) AS c(n, s, d, i, o);

INSERT INTO Products (Name, Slug, Description, ShortDescription, SKU, Price, CompareAtPrice, CategoryId, IsFeatured, Stock, LowStockThreshold, TaxClassId, HsnCode, CreatedAt)
SELECT v.n, replace(v.img, '.webp', ''), v.n || ', cleaned, graded and packed fresh each week in a resealable pouch.', v.s, v.sku, v.p, round(v.p * 1.15),
       (SELECT Id FROM Categories WHERE Name = v.c), v.f, v.st, 10, (SELECT Id FROM TaxClasses WHERE Name = 'GST 5%'), '0802', NOW() - INTERVAL '14 months'
FROM (VALUES
    ('California Almonds', 'Crunchy, everyday favourite', 'ALM-CAL', 980, 'Almonds', TRUE, 64, 'california-almonds.webp'),
    ('Mamra Almonds', 'Rich in oil, small batch', 'ALM-MAM', 2450, 'Almonds', TRUE, 7, 'mamra-almonds.webp'),
    ('Whole Cashews W240', 'Large, creamy, unbroken', 'CSH-240', 1120, 'Cashews', TRUE, 88, 'whole-cashews.webp'),
    ('Roasted Salted Cashews', 'Slow roasted, rock salt', 'CSH-RST', 1260, 'Cashews', FALSE, 0, 'roasted-cashews.webp'),
    ('Iranian Pistachios', 'Naturally opened shells', 'PST-IRN', 1680, 'Pistachios', TRUE, 41, 'iranian-pistachios.webp'),
    ('Kashmiri Walnut Kernels', 'Light halves from the valley', 'WAL-KSH', 1390, 'Walnuts', FALSE, 5, 'kashmiri-walnuts.webp'),
    ('Afghan Black Raisins', 'Seedless and tangy', 'RSN-AFG', 540, 'Raisins', FALSE, 120, 'black-raisins.webp'),
    ('Golden Raisins', 'Plump and sweet', 'RSN-GLD', 420, 'Raisins', FALSE, 96, 'golden-raisins.webp'),
    ('Medjool Dates', 'Soft, caramel sweetness', 'DAT-MDJ', 1540, 'Dates', TRUE, 33, 'medjool-dates.webp'),
    ('Ajwa Dates', 'From Madinah', 'DAT-AJW', 2100, 'Dates', FALSE, 9, 'ajwa-dates.webp'),
    ('Daily Trail Mix', 'Five nuts, no sugar', 'MIX-DLY', 1180, 'Mixes & Gifts', TRUE, 52, 'trail-mix.webp'),
    ('Festive Gift Box', 'Four jars in a wooden box', 'GFT-FST', 1899, 'Mixes & Gifts', TRUE, 24, 'gift-box.webp')) AS v(n, s, sku, p, c, f, st, img);

INSERT INTO ProductImages (ProductId, ImageUrl, AltText, IsPrimary)
SELECT Id, current_setting('demo.assets') || Slug || '.webp', Name, TRUE FROM Products;

INSERT INTO ProductSizes (ProductId, Name, DisplayOrder, Stock, Price)
SELECT p.Id, x.n, x.o, p.Stock / 3 + CASE WHEN x.o < p.Stock % 3 THEN 1 ELSE 0 END, round(p.Price * x.m)
FROM Products p, (VALUES ('250g', 0, 0.25), ('500g', 1, 0.5), ('1kg', 2, 1.0)) AS x(n, o, m);

INSERT INTO ProductPromoCodes (Code, ProductId, DiscountType, DiscountValue)
SELECT 'FESTIVE10', Id, 'percent', 10 FROM Products WHERE SKU = 'GFT-FST';

INSERT INTO Banners (Title, Subtitle, Description, ImageUrl, ButtonText, ButtonLink, DisplayOrder) VALUES
    ('Gift boxes are here', 'Festive season', 'Four jars of our best, in a box worth keeping.', current_setting('demo.assets') || 'gift-box.webp', 'Shop gifts', '/shop/products', 1),
    ('Fresh from Kashmir', 'New harvest', 'This season''s walnuts have landed.', current_setting('demo.assets') || 'kashmiri-walnuts.webp', 'See walnuts', '/shop/products', 2);

INSERT INTO SizeCharts (Name, Description, Unit) VALUES ('Gift box sizes', 'Outer size of each gift box', 'cm');

-- ---- People ----------------------------------------------------------
INSERT INTO Users (Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, CreatedAt)
SELECT lower(f || '.' || l || i) || '@example.com', '', f, l, '90000' || lpad(i::text, 5, '0'), 'Customer',
       CASE WHEN i <= 2 THEN date_trunc('day', NOW()) + (NOW() - date_trunc('day', NOW())) * random() ELSE NOW() - INTERVAL '1 day' - random() * INTERVAL '330 days' END
FROM (SELECT i,
        (ARRAY['Aarav','Diya','Kabir','Meera','Rohan','Sana','Imran','Priya','Vikram','Fatima','Arjun','Neha'])[1 + i % 12] AS f,
        (ARRAY['Sharma','Khan','Patel','Iyer','Reddy','Mehta','Siddiqui','Nair'])[1 + (i * 7 + i / 12) % 8] AS l
      FROM generate_series(1, 64) AS i) q;

INSERT INTO Users (Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, PaymentMethod, UPIId, CreatedAt) VALUES
    ('bilal.agent@example.com', '', 'Bilal', 'Lone', '9000090001', 'DeliveryAgent', 'UPI', 'bilal@example', NOW() - INTERVAL '8 months'),
    ('suresh.agent@example.com', '', 'Suresh', 'Kumar', '9000090002', 'DeliveryAgent', 'UPI', 'suresh@example', NOW() - INTERVAL '6 months'),
    ('anita.agent@example.com', '', 'Anita', 'Das', '9000090003', 'DeliveryAgent', 'UPI', 'anita@example', NOW() - INTERVAL '3 months');

INSERT INTO Addresses (UserId, FullName, PhoneNumber, AddressLine1, City, State, PostalCode, IsDefault)
SELECT u.Id, u.FirstName || ' ' || u.LastName, u.PhoneNumber, (10 + u.n * 3) || ' ' || (ARRAY['MG Road','Lake View Street','Station Road','Garden Lane'])[1 + u.n % 4],
       c.city, c.state, c.pin, TRUE
FROM (SELECT *, row_number() OVER (ORDER BY Email)::int AS n FROM Users WHERE Role = 'Customer') u
JOIN (VALUES (0, 'Pune', 'Maharashtra', '411001'), (1, 'Mumbai', 'Maharashtra', '400050'), (2, 'New Delhi', 'Delhi', '110001'),
             (3, 'Hyderabad', 'Telangana', '500001'), (4, 'Srinagar', 'Jammu and Kashmir', '190001'), (5, 'Bengaluru', 'Karnataka', '560001')) AS c(k, city, state, pin)
  ON c.k = u.n % 6;

-- ---- Orders: a year of trade, busier lately ----------------------------
DO $$
DECLARE
    i INT; k INT; qty INT; weight NUMERIC; pack TEXT; unit NUMERIC;
    addr RECORD; prod RECORD;
    oid UUID; placed TIMESTAMP; st TEXT; pay TEXT; method TEXT; sub NUMERIC; ship NUMERIC;
BEGIN
    FOR i IN 1..320 LOOP
        SELECT Id, UserId INTO addr FROM Addresses ORDER BY random() LIMIT 1;
        IF i <= 14 THEN
            -- Today, at any time up to now.
            placed := date_trunc('day', NOW()) + (NOW() - date_trunc('day', NOW())) * random();
            st := (ARRAY['Pending','Pending','Pending','Pending','Pending','Confirmed','Confirmed','Confirmed','Processing','Processing','Pending','Confirmed','Processing','Shipped'])[i];
        ELSE
            placed := NOW() - INTERVAL '1 day' - power(random(), 1.45) * INTERVAL '350 days';
            st := CASE WHEN random() < 0.05 THEN 'Cancelled'
                       WHEN placed > NOW() - INTERVAL '5 days' THEN (ARRAY['Confirmed','Processing','Shipped','Shipped'])[1 + floor(random() * 4)::int]
                       ELSE 'Delivered' END;
        END IF;
        method := CASE WHEN random() < 0.55 THEN 'Razorpay' ELSE 'COD' END;
        pay := CASE WHEN st = 'Cancelled' THEN 'Refunded' WHEN st = 'Delivered' OR method = 'Razorpay' THEN 'Paid' ELSE 'Pending' END;
        oid := gen_random_uuid();
        INSERT INTO Orders (Id, OrderNumber, CustomerId, OrderDate, Status, SubTotal, TotalAmount, PaymentStatus, PaymentMethod, ShippingAddressId, CreatedAt,
                            ConfirmedAt, ProcessingAt, ShippedAt, DeliveredAt, CancelledAt)
        VALUES (oid, 'ORD-' || to_char(placed, 'YYYYMMDD') || '-' || upper(substr(md5(i::text), 1, 6)), addr.UserId, placed, st, 0, 0, pay, method, addr.Id, placed,
                CASE WHEN st NOT IN ('Pending', 'Cancelled') THEN LEAST(placed + INTERVAL '40 minutes', NOW()::timestamp) END,
                CASE WHEN st IN ('Processing', 'Shipped', 'Delivered') THEN LEAST(placed + INTERVAL '4 hours', NOW()::timestamp) END,
                CASE WHEN st IN ('Shipped', 'Delivered') THEN LEAST(placed + INTERVAL '1 day', NOW()::timestamp) END,
                CASE WHEN st = 'Delivered' THEN LEAST(placed + INTERVAL '3 days', NOW()::timestamp) END,
                CASE WHEN st = 'Cancelled' THEN LEAST(placed + INTERVAL '2 hours', NOW()::timestamp) END);
        sub := 0;
        FOR k IN 1..1 + floor(random() * 3)::int LOOP
            SELECT * INTO prod FROM Products ORDER BY random() * CASE WHEN IsFeatured THEN 0.5 ELSE 1 END LIMIT 1;
            qty := 1 + floor(random() * 2)::int;
            SELECT x.n, x.m INTO pack, weight FROM (VALUES ('250g', 0.25), ('500g', 0.5), ('1kg', 1.0)) AS x(n, m) ORDER BY random() LIMIT 1;
            unit := round(prod.Price * weight);
            INSERT INTO OrderItems (OrderId, ProductId, ProductName, SKU, Quantity, UnitPrice, TotalPrice, Size, TaxRate, TaxableAmount, TaxAmount, HsnCode)
            VALUES (oid, prod.Id, prod.Name, prod.SKU, qty, unit, unit * qty, pack, 5, unit * qty, round(unit * qty * 0.05, 2), prod.HsnCode);
            sub := sub + unit * qty;
        END LOOP;
        ship := CASE WHEN sub >= 500 THEN 0 ELSE 50 END;
        UPDATE Orders SET SubTotal = sub, Tax = round(sub * 0.05, 2), ShippingCost = ship, TotalAmount = sub + round(sub * 0.05, 2) + ship WHERE Id = oid;
    END LOOP;
END $$;

-- ---- Delivery --------------------------------------------------------
INSERT INTO DeliveryAssignments (OrderId, DeliveryAgentId, AssignedBy, Status, EstimatedDeliveryDate, ActualDeliveryDate, CreatedAt)
SELECT o.Id, a.Id, (SELECT Id FROM Users WHERE Role = 'Admin' LIMIT 1),
       CASE WHEN o.Status = 'Delivered' THEN 'Delivered' ELSE (ARRAY['Assigned', 'PickedUp', 'InTransit', 'OutForDelivery'])[1 + o.n % 4] END,
       (o.OrderDate + INTERVAL '3 days')::date, o.DeliveredAt::date, o.ShippedAt
FROM (SELECT *, row_number() OVER (ORDER BY OrderDate DESC)::int AS n FROM Orders WHERE Status IN ('Shipped', 'Delivered')) o
JOIN (SELECT Id, row_number() OVER (ORDER BY Email)::int AS k FROM Users WHERE Role = 'DeliveryAgent') a ON a.k = 1 + o.n % 3
WHERE o.n <= 60;

UPDATE Orders o SET DeliveryAgentId = d.DeliveryAgentId, DeliveryStatus = d.Status, AssignedAt = d.CreatedAt, ActualDeliveredAt = o.DeliveredAt
FROM DeliveryAssignments d WHERE d.OrderId = o.Id;

INSERT INTO DeliveryStatusHistory (DeliveryAssignmentId, OrderId, DeliveryAgentId, NewStatus, CreatedAt, CreatedBy)
SELECT Id, OrderId, DeliveryAgentId, Status, COALESCE(ActualDeliveryDate::timestamp, CreatedAt), DeliveryAgentId FROM DeliveryAssignments;

INSERT INTO DeliveryEarnings (DeliveryAgentId, DeliveryAssignmentId, OrderId, BaseEarning, BonusEarning, TotalEarning, IsPaid, PaidAt, CreatedAt, ClaimStatus)
SELECT d.DeliveryAgentId, d.Id, d.OrderId, 50, b.bonus, 50 + b.bonus, old.paid, CASE WHEN old.paid THEN NOW() - INTERVAL '7 days' END, d.ActualDeliveryDate,
       CASE WHEN old.paid THEN 'Paid' ELSE 'Unclaimed' END
FROM DeliveryAssignments d JOIN Orders o ON o.Id = d.OrderId
CROSS JOIN LATERAL (SELECT CASE WHEN o.PaymentMethod = 'COD' THEN 10 ELSE 0 END AS bonus) b
CROSS JOIN LATERAL (SELECT d.ActualDeliveryDate < CURRENT_DATE - 14 AS paid) old
WHERE d.Status = 'Delivered';

UPDATE Users u SET TotalEarnings = e.total, PaidEarnings = e.paid, PendingEarnings = e.total - e.paid
FROM (SELECT DeliveryAgentId, SUM(TotalEarning) AS total, COALESCE(SUM(TotalEarning) FILTER (WHERE IsPaid), 0) AS paid FROM DeliveryEarnings GROUP BY 1) e
WHERE e.DeliveryAgentId = u.Id;

-- ---- Returns -----------------------------------------------------------
INSERT INTO ReturnRequests (ReturnNumber, OrderId, CustomerId, Status, Reason, CreatedAt)
SELECT 'RET-' || to_char(NOW(), 'YYMM') || '-' || lpad(n::text, 4, '0'), Id, CustomerId,
       (ARRAY['Requested', 'Requested', 'Approved', 'PickedUp', 'Refunded', 'Rejected'])[n],
       (ARRAY['Pack arrived torn', 'Ordered the wrong weight', 'Seal was open', 'Wrong item sent', 'Pack arrived torn', 'Changed my mind'])[n],
       LEAST(DeliveredAt + INTERVAL '1 day', NOW()::timestamp)
FROM (SELECT *, row_number() OVER (ORDER BY DeliveredAt DESC)::int AS n FROM Orders WHERE Status = 'Delivered') o
WHERE n <= 6;

INSERT INTO ReturnRequestItems (ReturnRequestId, OrderItemId, ProductId, ProductName, Quantity, UnitPrice)
SELECT DISTINCT ON (r.Id) r.Id, i.Id, i.ProductId, i.ProductName, 1, i.UnitPrice FROM ReturnRequests r JOIN OrderItems i ON i.OrderId = r.OrderId;

UPDATE ReturnRequests r SET RefundAmount = i.UnitPrice, ProcessedAt = CASE WHEN r.Status <> 'Requested' THEN NOW() - INTERVAL '3 hours' END
FROM ReturnRequestItems i WHERE i.ReturnRequestId = r.Id;

-- ---- Reviews, messages, alerts -------------------------------------------
INSERT INTO Reviews (ProductId, UserId, Rating, ReviewText, IsApproved, IsVerifiedPurchase, CreatedAt)
SELECT DISTINCT ON (i.ProductId, o.CustomerId) i.ProductId, o.CustomerId, r.stars, r.words, o.n > 9, TRUE, o.DeliveredAt + INTERVAL '2 days'
FROM (SELECT *, row_number() OVER (ORDER BY OrderDate DESC)::int AS n FROM Orders WHERE Status = 'Delivered' AND DeliveredAt < NOW() - INTERVAL '3 days') o
JOIN OrderItems i ON i.OrderId = o.Id
JOIN (VALUES (0, 5, 'Very fresh and crunchy. The pouch reseals well.'), (1, 4, 'Good quality, delivery took a day longer than expected.'),
             (2, 5, 'Bought for Eid gifts, everyone asked where they came from.'), (3, 5, 'Same quality every month. Third order now.'),
             (4, 3, 'Taste is good but a few pieces were broken.'), (5, 4, 'Nice size and not too salty.')) AS r(k, stars, words) ON r.k = o.n % 6
WHERE o.n <= 34;

INSERT INTO ContactMessages (Name, Email, Phone, Subject, Message, IsRead, CreatedAt)
SELECT u.FirstName || ' ' || u.LastName, u.Email, u.PhoneNumber, m.subject, m.body, m.seen, NOW() - m.ago
FROM (VALUES (1, 'Gift boxes for a wedding', 'Hi, we need 120 gift boxes for the second week of next month. Can you share a bulk price?', FALSE, INTERVAL '50 minutes'),
             (2, 'Shelf life', 'How long do the walnut kernels stay fresh once the pouch is open?', FALSE, INTERVAL '5 hours'),
             (3, 'Change address', 'I moved last week. Can my order go to the new address?', TRUE, INTERVAL '1 day'),
             (4, 'Reselling', 'I run a small cafe and want to buy 10kg of cashews every month.', TRUE, INTERVAL '3 days')) AS m(k, subject, body, seen, ago)
JOIN (SELECT *, row_number() OVER (ORDER BY Email)::int AS n FROM Users WHERE Role = 'Customer') u ON u.n = m.k * 5;

INSERT INTO StockNotifications (ProductId, Email, UserId, CreatedAt)
SELECT (SELECT Id FROM Products WHERE SKU = 'CSH-RST'), Email, Id, NOW() - random() * INTERVAL '6 days'
FROM Users WHERE Role = 'Customer' ORDER BY Email LIMIT 7;

INSERT INTO ChatConversations (UserId, LastMessageAt, LastMessagePreview, UnreadByAdmin)
SELECT u.Id, NOW() - INTERVAL '12 minutes' * u.n, (ARRAY['Is the gift box in stock?', 'Great, thank you!', 'When will my order ship?'])[u.n], CASE WHEN u.n = 2 THEN 0 ELSE 1 END
FROM (SELECT Id, row_number() OVER (ORDER BY PhoneNumber)::int AS n FROM Users WHERE Role = 'Customer') u WHERE u.n <= 3;

INSERT INTO ChatMessages (ConversationId, SenderRole, SenderId, SenderName, Content, IsRead, CreatedAt)
SELECT t.Id, m.who, CASE WHEN m.who = 'customer' THEN t.UserId END, CASE WHEN m.who = 'customer' THEN u.FirstName ELSE 'Store' END,
       COALESCE(m.words, t.LastMessagePreview), m.words IS NOT NULL OR t.UnreadByAdmin = 0, t.LastMessageAt - m.ago
FROM ChatConversations t JOIN Users u ON u.Id = t.UserId
CROSS JOIN (VALUES ('customer', 'Hello', INTERVAL '6 minutes'), ('admin', 'Hi! How can we help?', INTERVAL '4 minutes'), ('customer', NULL, INTERVAL '0 minutes')) AS m(who, words, ago);

INSERT INTO Notifications (UserId, Title, Message, Type, IsRead, CreatedAt)
SELECT (SELECT Id FROM Users WHERE Role = 'Admin' LIMIT 1), n.title, n.body, n.kind, n.seen, NOW() - n.ago
FROM (VALUES ('New orders', 'You have new orders waiting to be confirmed.', 'Order', FALSE, INTERVAL '9 minutes'),
             ('Low stock', 'Kashmiri Walnut Kernels: 5 left.', 'Stock', FALSE, INTERVAL '2 hours'),
             ('Out of stock', 'Roasted Salted Cashews sold out.', 'Stock', FALSE, INTERVAL '7 hours'),
             ('Return requested', 'A customer asked to return an order.', 'Order', TRUE, INTERVAL '1 day')) AS n(title, body, kind, seen, ago);

-- Recorded last: its presence means the demo store is complete.
INSERT INTO DemoInfo DEFAULT VALUES;
