-- ====================================================================
-- FRESH DATABASE SETUP (complete, single file) - PostgreSQL (tested on 18)
-- ====================================================================
-- Creates everything the app needs: 49 tables, functions, triggers,
-- indexes and starter settings. Replaces running the other scripts in
-- this folder and in Backend/ClothingBrand.API/Migrations one by one.
--
-- HOW TO RUN
--   1. Create an empty database named DMS.
--   2. Open a query window ON THAT DATABASE and run this whole file.
--
-- SAFE: stops without changing anything if the tables already exist.
--
-- SuperAdmin login: http://localhost:4200/super-admin
--   Password: SuperAdmin@123   (change it after the first login)
-- No admin, customer, category or product is created.
-- ====================================================================

BEGIN;

DO $guard$
BEGIN
    IF to_regclass('public.users') IS NOT NULL OR to_regclass('public.brandsettings') IS NOT NULL THEN
        RAISE EXCEPTION 'This database already has the app tables. Nothing was changed. Use a new, empty database.';
    END IF;
END $guard$;

--
-- PostgreSQL database dump
--

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

--
-- Name: fn_getproductaveragerating(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_getproductaveragerating(p_product_id uuid) RETURNS numeric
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

--
-- Name: fn_getproductreviewcount(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_getproductreviewcount(p_product_id uuid) RETURNS integer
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

--
-- Name: sp_createnotification(uuid, character varying, text, character varying, character varying, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_createnotification(p_user_id uuid, p_title character varying, p_message text, p_type character varying DEFAULT 'Info'::character varying, p_related_entity_type character varying DEFAULT NULL::character varying, p_related_entity_id uuid DEFAULT NULL::uuid) RETURNS uuid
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

--
-- Name: sp_createorder(uuid, uuid, character varying, json, numeric, numeric, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_createorder(p_customer_id uuid, p_shipping_address_id uuid, p_payment_method character varying, p_items json, p_subtotal numeric, p_tax numeric, p_shipping_cost numeric, p_total_amount numeric) RETURNS TABLE(orderid uuid, ordernumber character varying)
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

--
-- Name: sp_getdailysalesreport(date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getdailysalesreport(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date) RETURNS TABLE(orderdate date, totalorders bigint, totalrevenue numeric, avgordervalue numeric, totalitems bigint)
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

--
-- Name: sp_getdashboardstats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getdashboardstats() RETURNS TABLE(totalorders bigint, totalrevenue numeric, pendingorders bigint, totalcustomers bigint, lowstockproducts bigint, todayorders bigint, todayrevenue numeric)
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

--
-- Name: sp_getorcreatecart(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getorcreatecart(p_user_id uuid) RETURNS uuid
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

--
-- Name: sp_getproductlisting(uuid, numeric, numeric, character varying, boolean, character varying, character varying, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getproductlisting(p_category_id uuid DEFAULT NULL::uuid, p_min_price numeric DEFAULT NULL::numeric, p_max_price numeric DEFAULT NULL::numeric, p_search_term character varying DEFAULT NULL::character varying, p_is_featured boolean DEFAULT NULL::boolean, p_sort_by character varying DEFAULT 'created_at'::character varying, p_sort_order character varying DEFAULT 'DESC'::character varying, p_page_number integer DEFAULT 1, p_page_size integer DEFAULT 20) RETURNS TABLE(productid uuid, productname character varying, slug character varying, shortdescription character varying, price numeric, compareatprice numeric, stock integer, isfeatured boolean, categoryname character varying, primaryimageurl character varying, totalcount bigint)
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
-- Name: sp_getproductsalesreport(date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getproductsalesreport(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date) RETURNS TABLE(productid uuid, productname character varying, sku character varying, categoryname character varying, totalquantitysold bigint, totalrevenue numeric, avgprice numeric, currentstock integer)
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

--
-- Name: sp_getstocklevels(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_getstocklevels() RETURNS TABLE(productid uuid, productname character varying, sku character varying, categoryname character varying, currentstock integer, lowstockthreshold integer, stockstatus character varying, stockvalue numeric)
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

--
-- Name: sp_gettopcustomers(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_gettopcustomers(p_limit integer DEFAULT 10) RETURNS TABLE(customerid uuid, customername character varying, email character varying, totalorders bigint, totalspent numeric, avgordervalue numeric, lastorderdate timestamp without time zone)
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

--
-- Name: sp_updateorderstatus(uuid, character varying, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sp_updateorderstatus(p_order_id uuid, p_status character varying, p_admin_notes text DEFAULT NULL::text) RETURNS boolean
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

--
-- Name: update_delivery_assignment_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_delivery_assignment_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

--
-- Name: update_email_settings_timestamp(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_email_settings_timestamp() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid NOT NULL,
    fullname character varying(200) NOT NULL,
    phonenumber character varying(20) NOT NULL,
    addressline1 character varying(300) NOT NULL,
    addressline2 character varying(300),
    city character varying(100) NOT NULL,
    state character varying(100) NOT NULL,
    postalcode character varying(20) NOT NULL,
    country character varying(100) DEFAULT 'India'::character varying,
    isdefault boolean DEFAULT false,
    addresstype character varying(20) DEFAULT 'Shipping'::character varying,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: adminalerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.adminalerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    message text NOT NULL,
    level character varying(20) DEFAULT 'info'::character varying NOT NULL,
    actionlabel character varying(100),
    actionurl character varying(500),
    isactive boolean DEFAULT true NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: auditlog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auditlog (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    action character varying(64) NOT NULL,
    performedby character varying(64) NOT NULL,
    performedbyemail character varying(255),
    targetuserid uuid,
    targetemail character varying(255),
    targetrole character varying(32),
    details text,
    ipaddress character varying(64),
    useragent character varying(512),
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(255) NOT NULL,
    subtitle character varying(255),
    description text,
    imageurl character varying(500) NOT NULL,
    buttontext character varying(100),
    buttonlink character varying(255),
    displayorder integer DEFAULT 0,
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    secondarybuttontext character varying(100),
    secondarybuttonlink character varying(255)
);

--
-- Name: bannersettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bannersettings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usecarousel boolean DEFAULT false,
    autoplayinterval integer DEFAULT 5000,
    showindicators boolean DEFAULT true,
    showarrows boolean DEFAULT true,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: brandsettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brandsettings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    brandname character varying(200) DEFAULT 'ARN-ME'::character varying NOT NULL,
    brandtagline character varying(500),
    logourl character varying(500),
    faviconurl character varying(500),
    primarycolor character varying(7) DEFAULT '#53d22d'::character varying NOT NULL,
    primarydark character varying(7) DEFAULT '#3fa822'::character varying NOT NULL,
    primarylight character varying(7) DEFAULT '#7de55e'::character varying NOT NULL,
    secondarycolor character varying(7) DEFAULT '#152012'::character varying NOT NULL,
    accentcolor character varying(7) DEFAULT '#ff9800'::character varying NOT NULL,
    buttonprimarybg character varying(7) DEFAULT '#53d22d'::character varying NOT NULL,
    buttonprimarytext character varying(7) DEFAULT '#152012'::character varying NOT NULL,
    buttonsecondarybg character varying(7) DEFAULT '#18181b'::character varying NOT NULL,
    buttonsecondarytext character varying(7) DEFAULT '#ffffff'::character varying NOT NULL,
    successcolor character varying(7) DEFAULT '#28a745'::character varying,
    dangercolor character varying(7) DEFAULT '#dc3545'::character varying,
    warningcolor character varying(7) DEFAULT '#ffc107'::character varying,
    infocolor character varying(7) DEFAULT '#17a2b8'::character varying,
    sidebarbgcolor character varying(7) DEFAULT '#1e293b'::character varying,
    sidebartextcolor character varying(7) DEFAULT '#94a3b8'::character varying,
    sidebarhovercolor character varying(7) DEFAULT '#334155'::character varying,
    headerbgcolor character varying(7) DEFAULT '#ffffff'::character varying,
    bodybgcolor character varying(7) DEFAULT '#f5f5f5'::character varying,
    fontfamily character varying(200) DEFAULT 'Manrope, Inter, Roboto, sans-serif'::character varying,
    footertext character varying(500),
    copyrighttext character varying(200),
    supportemail character varying(255),
    supportphone character varying(50),
    showsociallogin boolean DEFAULT true,
    showpoweredby boolean DEFAULT true,
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    storeaddress text,
    aboutcontent text,
    contactcontent text,
    enabledeliverymodule boolean DEFAULT false NOT NULL,
    merchantstate character varying(100),
    gstin character varying(20),
    businessregistrationnumber character varying(50),
    whatsappnumber character varying(20),
    facebookurl character varying(500),
    instagramurl character varying(500),
    youtubeurl character varying(500),
    twitterurl character varying(500),
    linkedinurl character varying(500),
    pinteresturl character varying(500),
    chatretentionhours integer DEFAULT 24 NOT NULL,
    idletimeoutminutes integer DEFAULT 5 NOT NULL,
    returnpolicycontent text,
    enablepromocodes boolean DEFAULT false NOT NULL,
    allowcod boolean DEFAULT true NOT NULL,
    allowonlinepayment boolean DEFAULT true NOT NULL,
    enablelivechat boolean DEFAULT false NOT NULL,
    enablereturns boolean DEFAULT false NOT NULL,
    returnwindowdays integer DEFAULT 7 NOT NULL,
    shippingcharge numeric(10,2) DEFAULT 50 NOT NULL,
    freeshippingthreshold numeric(10,2) DEFAULT 500 NOT NULL,
    maintenancemode boolean DEFAULT false NOT NULL,
    maintenancemessage text
);

--
-- Name: cartitems; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cartitems (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    cartid uuid NOT NULL,
    productid uuid NOT NULL,
    productvariantid uuid,
    quantity integer DEFAULT 1 NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    size character varying(20),
    color character varying(50),
    CONSTRAINT cartitems_quantity_check CHECK ((quantity > 0))
);

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    slug character varying(250) NOT NULL,
    description text,
    imageurl character varying(500),
    parentcategoryid uuid,
    displayorder integer DEFAULT 0,
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    varianttype character varying(20) DEFAULT 'simple'::character varying NOT NULL,
    pricing_mode character varying(20) DEFAULT 'fixed'::character varying NOT NULL,
    unit_label character varying(20),
    option_types jsonb DEFAULT '[]'::jsonb NOT NULL,
    attributes jsonb DEFAULT '[]'::jsonb NOT NULL
);

--
-- Name: chatconversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chatconversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid,
    guesttoken character varying(64),
    guestname character varying(120),
    guestemail character varying(200),
    lastmessageat timestamp with time zone,
    lastmessagepreview text,
    unreadbycustomer integer DEFAULT 0 NOT NULL,
    unreadbyadmin integer DEFAULT 0 NOT NULL,
    isactive boolean DEFAULT true NOT NULL,
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_chatconv_owner CHECK ((((userid IS NOT NULL) AND (guesttoken IS NULL)) OR ((userid IS NULL) AND (guesttoken IS NOT NULL))))
);

--
-- Name: chatmessages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chatmessages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversationid uuid NOT NULL,
    senderrole character varying(20) NOT NULL,
    senderid uuid,
    sendername character varying(200),
    content text NOT NULL,
    isread boolean DEFAULT false NOT NULL,
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_chatmsg_role CHECK (((senderrole)::text = ANY ((ARRAY['customer'::character varying, 'admin'::character varying])::text[])))
);

--
-- Name: claim_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.claim_number_seq
    START WITH 1000
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: claimearnings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.claimearnings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    claimid uuid NOT NULL,
    earningid uuid NOT NULL,
    amount numeric(10,2) NOT NULL
);

--
-- Name: claimstatushistory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.claimstatushistory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    claimid uuid NOT NULL,
    previousstatus character varying(30),
    newstatus character varying(30) NOT NULL,
    notes text,
    changedby uuid NOT NULL,
    changedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: contactmessages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contactmessages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(50),
    subject character varying(120) NOT NULL,
    message text NOT NULL,
    isread boolean DEFAULT false NOT NULL,
    ipaddress character varying(64),
    useragent character varying(500),
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    replytext text,
    repliedat timestamp with time zone
);

--
-- Name: deliveryassignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deliveryassignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    orderid uuid NOT NULL,
    deliveryagentid uuid NOT NULL,
    assignedby uuid NOT NULL,
    status character varying(30) DEFAULT 'Assigned'::character varying NOT NULL,
    priority character varying(20) DEFAULT 'Normal'::character varying,
    estimateddeliverydate date,
    actualdeliverydate date,
    notes text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: deliveryearnings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deliveryearnings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    deliveryagentid uuid NOT NULL,
    deliveryassignmentid uuid NOT NULL,
    orderid uuid NOT NULL,
    baseearning numeric(10,2) NOT NULL,
    bonusearning numeric(10,2) DEFAULT 0.00,
    totalearning numeric(10,2) NOT NULL,
    earningtype character varying(50) DEFAULT 'Delivery'::character varying NOT NULL,
    notes text,
    ispaid boolean DEFAULT false NOT NULL,
    paidat timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    claimid uuid,
    claimstatus character varying(30) DEFAULT 'Unclaimed'::character varying
);

--
-- Name: deliveryearningsettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deliveryearningsettings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    earningperdelivery numeric(10,2) DEFAULT 50.00 NOT NULL,
    earningperkm numeric(10,2) DEFAULT 0.00,
    bonusforcod numeric(10,2) DEFAULT 10.00,
    minimumearning numeric(10,2) DEFAULT 30.00,
    maximumearning numeric(10,2) DEFAULT 200.00,
    isactive boolean DEFAULT true NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedby uuid
);

--
-- Name: deliverystatushistory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deliverystatushistory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    deliveryassignmentid uuid NOT NULL,
    orderid uuid NOT NULL,
    deliveryagentid uuid NOT NULL,
    previousstatus character varying(30),
    newstatus character varying(30) NOT NULL,
    notes text,
    photourl character varying(500),
    latitude numeric(10,8),
    longitude numeric(11,8),
    recipientname character varying(200),
    recipientsignature character varying(500),
    failurereason character varying(200),
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    createdby uuid NOT NULL
);

--
-- Name: earningclaims; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.earningclaims (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    claimnumber character varying(20) NOT NULL,
    deliveryagentid uuid NOT NULL,
    claimamount numeric(12,2) NOT NULL,
    status character varying(30) DEFAULT 'Pending'::character varying NOT NULL,
    requestedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    agentnotes text,
    approvedat timestamp without time zone,
    approvedby uuid,
    approvalnotes text,
    rejectionreason text,
    processedat timestamp without time zone,
    processedby uuid,
    paymentmethod character varying(50),
    transactionid character varying(100),
    paymentnotes text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: emaillogs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.emaillogs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider character varying(50) NOT NULL,
    emailtype character varying(50) NOT NULL,
    recipientemail character varying(255) NOT NULL,
    subject character varying(500),
    status character varying(50) DEFAULT 'Pending'::character varying NOT NULL,
    errormessage text,
    providermessageid character varying(255),
    retrycount integer DEFAULT 0 NOT NULL,
    sentat timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: emailservicesettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.emailservicesettings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    isemailserviceenabled boolean DEFAULT false NOT NULL,
    activeprovider character varying(50) DEFAULT 'Brevo'::character varying NOT NULL,
    brevoapikey character varying(500),
    brevosenderemail character varying(255),
    brevosendername character varying(100),
    brevoisconfigured boolean DEFAULT false NOT NULL,
    resendapikey character varying(500),
    resendsenderemail character varying(255),
    resendsendername character varying(100),
    resendisconfigured boolean DEFAULT false NOT NULL,
    enablefallback boolean DEFAULT true NOT NULL,
    fallbackprovider character varying(50),
    maxemailsperminute integer DEFAULT 30 NOT NULL,
    maxemailsperhour integer DEFAULT 500 NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedby character varying(100)
);

--
-- Name: emailtemplates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.emailtemplates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    templatekey character varying(100) NOT NULL,
    templatename character varying(200) NOT NULL,
    subject character varying(500) NOT NULL,
    htmlbody text NOT NULL,
    textbody text,
    isactive boolean DEFAULT true NOT NULL,
    variables text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: errorlogs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.errorlogs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    errortype character varying(200) NOT NULL,
    errormessage text NOT NULL,
    stacktrace text,
    endpoint character varying(500),
    httpmethod character varying(10),
    requestpath character varying(1000),
    requestbody text,
    querystring text,
    userid uuid,
    username character varying(200),
    ipaddress character varying(50),
    useragent character varying(500),
    source character varying(200),
    additionaldata jsonb,
    severity character varying(20) DEFAULT 'Error'::character varying,
    isresolved boolean DEFAULT false,
    resolvednote text,
    resolvedby character varying(200),
    resolvedat timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: guestreturnotps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guestreturnotps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    orderid uuid NOT NULL,
    email character varying(255) NOT NULL,
    otpcode character varying(6) NOT NULL,
    otpexpiry timestamp without time zone NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: menuaccess; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menuaccess (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid NOT NULL,
    menukey character varying(100) NOT NULL,
    hasaccess boolean DEFAULT true NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid NOT NULL,
    title character varying(255) NOT NULL,
    message text NOT NULL,
    type character varying(50) DEFAULT 'Info'::character varying,
    isread boolean DEFAULT false,
    relatedentitytype character varying(50),
    relatedentityid uuid,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: orderitems; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orderitems (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    orderid uuid NOT NULL,
    productid uuid NOT NULL,
    productvariantid uuid,
    productname character varying(300) NOT NULL,
    sku character varying(100) NOT NULL,
    quantity integer NOT NULL,
    unitprice numeric(10,2) NOT NULL,
    totalprice numeric(10,2) NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    taxableamount numeric(10,2) DEFAULT 0 NOT NULL,
    taxrate numeric(5,2) DEFAULT 0 NOT NULL,
    cgstamount numeric(10,2) DEFAULT 0 NOT NULL,
    sgstamount numeric(10,2) DEFAULT 0 NOT NULL,
    igstamount numeric(10,2) DEFAULT 0 NOT NULL,
    taxamount numeric(10,2) DEFAULT 0 NOT NULL,
    hsncode character varying(20),
    size character varying(20),
    color character varying(50),
    CONSTRAINT orderitems_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT orderitems_totalprice_check CHECK ((totalprice >= (0)::numeric)),
    CONSTRAINT orderitems_unitprice_check CHECK ((unitprice >= (0)::numeric))
);

--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ordernumber character varying(50) NOT NULL,
    customerid uuid NOT NULL,
    orderdate timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    status character varying(20) DEFAULT 'Pending'::character varying NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    tax numeric(10,2) DEFAULT 0,
    shippingcost numeric(10,2) DEFAULT 0,
    totalamount numeric(10,2) NOT NULL,
    paymentstatus character varying(20) DEFAULT 'Pending'::character varying NOT NULL,
    paymentmethod character varying(50),
    paymenttransactionid character varying(200),
    shippingaddressid uuid NOT NULL,
    notes text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deliverystatus character varying(30),
    deliveryagentid uuid,
    assignedat timestamp without time zone,
    actualdeliveredat timestamp without time zone,
    confirmedat timestamp without time zone,
    processingat timestamp without time zone,
    shippedat timestamp without time zone,
    deliveredat timestamp without time zone,
    cancelledat timestamp without time zone,
    promocode character varying(64),
    discountamount numeric(10,2) DEFAULT 0 NOT NULL,
    CONSTRAINT orders_shippingcost_check CHECK ((shippingcost >= (0)::numeric)),
    CONSTRAINT orders_subtotal_check CHECK ((subtotal >= (0)::numeric)),
    CONSTRAINT orders_tax_check CHECK ((tax >= (0)::numeric)),
    CONSTRAINT orders_totalamount_check CHECK ((totalamount >= (0)::numeric))
);

--
-- Name: paymentgateways; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.paymentgateways (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider character varying(32) NOT NULL,
    displayname character varying(128) NOT NULL,
    isenabled boolean DEFAULT false NOT NULL,
    isdefault boolean DEFAULT false NOT NULL,
    mode character varying(8) DEFAULT 'test'::character varying NOT NULL,
    keyid character varying(255) NOT NULL,
    keysecret text NOT NULL,
    webhooksecret text,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: productcolors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productcolors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    name character varying(100) NOT NULL,
    colorcode character varying(20) NOT NULL,
    displayorder integer DEFAULT 0,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: productimages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productimages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    imageurl character varying(500) NOT NULL,
    alttext character varying(200),
    displayorder integer DEFAULT 0,
    isprimary boolean DEFAULT false,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: productpromocodes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productpromocodes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(64) NOT NULL,
    productid uuid NOT NULL,
    discounttype character varying(16) NOT NULL,
    discountvalue numeric(10,2) NOT NULL,
    isactive boolean DEFAULT true NOT NULL,
    startdate timestamp without time zone,
    enddate timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT productpromocodes_discounttype_check CHECK (((discounttype)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[]))),
    CONSTRAINT productpromocodes_discountvalue_check CHECK ((discountvalue > (0)::numeric))
);

--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(300) NOT NULL,
    slug character varying(350) NOT NULL,
    description text,
    shortdescription character varying(500),
    sku character varying(100) NOT NULL,
    price numeric(10,2) NOT NULL,
    compareatprice numeric(10,2),
    categoryid uuid NOT NULL,
    isactive boolean DEFAULT true,
    isfeatured boolean DEFAULT false,
    stock integer DEFAULT 0,
    lowstockthreshold integer DEFAULT 5,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    taxclassid uuid,
    hsncode character varying(20),
    istaxable boolean DEFAULT true NOT NULL,
    sizechartid uuid,
    attribute_values jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT products_compareatprice_check CHECK ((compareatprice >= (0)::numeric)),
    CONSTRAINT products_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT products_stock_check CHECK ((stock >= 0))
);

--
-- Name: productsizes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productsizes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    name character varying(50) NOT NULL,
    displayorder integer DEFAULT 0,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL
);

--
-- Name: producttypepresets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producttypepresets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    presetkey character varying(50) NOT NULL,
    title character varying(100) NOT NULL,
    icon character varying(50) DEFAULT 'bi-box-seam'::character varying NOT NULL,
    description character varying(300),
    pricingmode character varying(20) DEFAULT 'fixed'::character varying NOT NULL,
    unitlabel character varying(20),
    optiontypes jsonb DEFAULT '[]'::jsonb NOT NULL,
    attributes jsonb DEFAULT '[]'::jsonb NOT NULL,
    displayorder integer DEFAULT 0 NOT NULL,
    isactive boolean DEFAULT true NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: productvariants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productvariants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    size character varying(20),
    color character varying(50),
    sku character varying(100) NOT NULL,
    price numeric(10,2),
    stock integer DEFAULT 0,
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT productvariants_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT productvariants_stock_check CHECK ((stock >= 0))
);

--
-- Name: returnrequestitems; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.returnrequestitems (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    returnrequestid uuid NOT NULL,
    orderitemid uuid NOT NULL,
    productid uuid NOT NULL,
    productname character varying(300) NOT NULL,
    quantity integer NOT NULL,
    unitprice numeric(10,2) NOT NULL,
    reason text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT returnrequestitems_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT returnrequestitems_unitprice_check CHECK ((unitprice >= (0)::numeric))
);

--
-- Name: returnrequests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.returnrequests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    returnnumber character varying(50) NOT NULL,
    orderid uuid NOT NULL,
    customerid uuid NOT NULL,
    status character varying(20) DEFAULT 'Requested'::character varying NOT NULL,
    reason text,
    adminnotes text,
    refundamount numeric(10,2) DEFAULT 0 NOT NULL,
    processedby uuid,
    processedat timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    guestemail character varying(255),
    pickupscheduleddate timestamp without time zone,
    CONSTRAINT returnrequests_refundamount_check CHECK ((refundamount >= (0)::numeric))
);

--
-- Name: reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    userid uuid NOT NULL,
    rating integer NOT NULL,
    reviewtext text,
    isapproved boolean DEFAULT false,
    isverifiedpurchase boolean DEFAULT false,
    adminnotes text,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

--
-- Name: shoppingcarts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shoppingcarts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    userid uuid NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

--
-- Name: sizechartrows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sizechartrows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sizechartid uuid NOT NULL,
    sizelabel character varying(40) NOT NULL,
    chest numeric(8,2),
    waist numeric(8,2),
    hip numeric(8,2),
    length numeric(8,2),
    sleeve numeric(8,2),
    displayorder integer DEFAULT 0 NOT NULL,
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: sizecharts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sizecharts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(120) NOT NULL,
    description text,
    unit character varying(4) DEFAULT 'cm'::character varying NOT NULL,
    isactive boolean DEFAULT true NOT NULL,
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_sizechart_unit CHECK (((unit)::text = ANY ((ARRAY['cm'::character varying, 'in'::character varying])::text[])))
);

--
-- Name: stocknotifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stocknotifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    productid uuid NOT NULL,
    email character varying(255) NOT NULL,
    userid uuid,
    createdat timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notifiedat timestamp with time zone
);

--
-- Name: superadminconfig; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.superadminconfig (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    passwordhash character varying(500) NOT NULL,
    lastaccessedat timestamp without time zone,
    failedattempts integer DEFAULT 0,
    islocked boolean DEFAULT false,
    lockoutendtime timestamp without time zone,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    passwordplain text
);

--
-- Name: taxclasses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.taxclasses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    ratepercent numeric(5,2) NOT NULL,
    description character varying(500),
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT taxclasses_ratepercent_check CHECK (((ratepercent >= (0)::numeric) AND (ratepercent <= (100)::numeric)))
);

--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    passwordhash character varying(500) NOT NULL,
    firstname character varying(100) NOT NULL,
    lastname character varying(100) NOT NULL,
    phonenumber character varying(20),
    role character varying(20) DEFAULT 'Customer'::character varying NOT NULL,
    isactive boolean DEFAULT true,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    totalearnings numeric(12,2) DEFAULT 0.00,
    pendingearnings numeric(12,2) DEFAULT 0.00,
    paidearnings numeric(12,2) DEFAULT 0.00,
    paymentmethod character varying(50),
    upiid character varying(100),
    bankaccountnumber character varying(50),
    bankifsc character varying(20),
    bankname character varying(100),
    bankaccountholdername character varying(200),
    walletprovider character varying(50),
    walletnumber character varying(20),
    otpcode character varying(10),
    otpexpiry timestamp without time zone,
    mustchangepassword boolean DEFAULT false NOT NULL
);

--
-- Data for Name: addresses; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: adminalerts; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: auditlog; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: bannersettings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.bannersettings (id, usecarousel, autoplayinterval, showindicators, showarrows, updatedat) VALUES ('3522913d-4c47-4f90-a392-9f00c534d7f6', false, 5000, true, true, '2026-12-16 18:10:25.605222');

--
-- Data for Name: brandsettings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.brandsettings (id, brandname, brandtagline, logourl, faviconurl, primarycolor, primarydark, primarylight, secondarycolor, accentcolor, buttonprimarybg, buttonprimarytext, buttonsecondarybg, buttonsecondarytext, successcolor, dangercolor, warningcolor, infocolor, sidebarbgcolor, sidebartextcolor, sidebarhovercolor, headerbgcolor, bodybgcolor, fontfamily, footertext, copyrighttext, supportemail, supportphone, showsociallogin, showpoweredby, isactive, createdat, updatedat, storeaddress, aboutcontent, contactcontent, enabledeliverymodule, merchantstate, gstin, businessregistrationnumber, whatsappnumber, facebookurl, instagramurl, youtubeurl, twitterurl, linkedinurl, pinteresturl, chatretentionhours, idletimeoutminutes, returnpolicycontent, enablepromocodes, allowcod, allowonlinepayment, enablelivechat, enablereturns, returnwindowdays, shippingcharge, freeshippingthreshold, maintenancemode, maintenancemessage) VALUES ('71ee7352-ac15-4448-a51f-52d0848f0c25', 'ARN-ME', 'The complete admin dashboard for modern clothing brands', NULL, NULL, '#53d22d', '#3fa822', '#7de55e', '#152012', '#ff9800', '#53d22d', '#152012', '#18181b', '#ffffff', '#28a745', '#dc3545', '#ffc107', '#17a2b8', '#1e293b', '#94a3b8', '#334155', '#ffffff', '#f5f5f5', 'Manrope, Inter, Roboto, sans-serif', 'Manage your store with elegance', '2024 Arn-Me. All rights reserved.', NULL, NULL, true, true, true, '2026-12-16 18:10:24.074078', '2026-12-16 18:10:24.074078', NULL, NULL, NULL, false, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 24, 5, NULL, false, true, true, false, false, 7, 50.00, 500.00, false, NULL);

--
-- Data for Name: cartitems; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: chatconversations; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: chatmessages; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: claimearnings; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: claimstatushistory; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: contactmessages; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: deliveryassignments; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: deliveryearnings; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: deliveryearningsettings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.deliveryearningsettings (id, earningperdelivery, earningperkm, bonusforcod, minimumearning, maximumearning, isactive, createdat, updatedat, updatedby) VALUES ('386bac6e-0390-493e-80c6-91735788540a', 50.00, 0.00, 10.00, 30.00, 200.00, true, '2026-12-16 18:10:25.125586', '2026-12-16 18:10:25.125586', NULL);

--
-- Data for Name: deliverystatushistory; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: earningclaims; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: emaillogs; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: emailservicesettings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.emailservicesettings (id, isemailserviceenabled, activeprovider, brevoapikey, brevosenderemail, brevosendername, brevoisconfigured, resendapikey, resendsenderemail, resendsendername, resendisconfigured, enablefallback, fallbackprovider, maxemailsperminute, maxemailsperhour, createdat, updatedat, updatedby) VALUES ('9f5aee3c-97b3-46ed-8d72-f4b63c525c3e', false, 'Brevo', NULL, NULL, NULL, false, NULL, NULL, NULL, false, true, NULL, 30, 500, '2026-12-16 18:10:25.685586', '2026-12-16 18:10:25.685586', NULL);

--
-- Data for Name: emailtemplates; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.emailtemplates (id, templatekey, templatename, subject, htmlbody, textbody, isactive, variables, createdat, updatedat) VALUES ('0e5a82fd-9584-4e0e-89be-46ae9e2ed2a5', 'password_reset', 'Password Reset', 'Reset Your Password - {{brandName}}', '<!DOCTYPE html>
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
</html>', 'Hello {{userName}},

You requested to reset your password. Use this verification code: {{resetCode}}

This code will expire in {{expiryMinutes}} minutes.

If you did not request this, please ignore this email.

{{copyrightText}}', true, '["userName", "resetCode", "expiryMinutes", "brandName", "primaryColor", "primaryDark", "copyrightText"]', '2026-12-16 18:10:25.712944', '2026-12-16 18:10:25.712944');
INSERT INTO public.emailtemplates (id, templatekey, templatename, subject, htmlbody, textbody, isactive, variables, createdat, updatedat) VALUES ('3afb7427-fc31-4ed5-952d-3498f5c2b853', 'otp_login', 'OTP Login Code', 'Your Login Code - {{brandName}}', '<!DOCTYPE html>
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
</html>', 'Hello,

Your one-time login code is: {{otpCode}}

This code will expire in {{expiryMinutes}} minutes.

If you did not request this code, please secure your account.

{{copyrightText}}', true, '["otpCode", "expiryMinutes", "brandName", "primaryColor", "primaryDark", "copyrightText"]', '2026-12-16 18:10:25.716336', '2026-12-16 18:10:25.716336');
INSERT INTO public.emailtemplates (id, templatekey, templatename, subject, htmlbody, textbody, isactive, variables, createdat, updatedat) VALUES ('434f30ed-93fd-4638-9da1-346b34c505db', 'welcome', 'Welcome Email', 'Welcome to {{brandName}}!', '<!DOCTYPE html>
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
</html>', 'Welcome {{userName}}!

Thank you for creating an account with {{brandName}}. We are excited to have you!

Start shopping at: {{shopUrl}}

{{copyrightText}}', true, '["userName", "brandName", "primaryColor", "primaryDark", "copyrightText", "shopUrl"]', '2026-12-16 18:10:25.717188', '2026-12-16 18:10:25.717188');
INSERT INTO public.emailtemplates (id, templatekey, templatename, subject, htmlbody, textbody, isactive, variables, createdat, updatedat) VALUES ('f8fef5ef-682f-44b3-842f-20660b476f90', 'order_confirmation', 'Order Confirmation', 'Order Confirmed #{{orderId}} - {{brandName}}', '<!DOCTYPE html>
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
</html>', 'Hello {{customerName}},

Thank you for your order!

Order ID: {{orderId}}
Order Date: {{orderDate}}
Total Amount: {{totalAmount}}
Payment Method: {{paymentMethod}}
Shipping Address: {{shippingAddress}}

Track your order at: {{trackOrderUrl}}

If you have any questions, please contact our support team.

{{copyrightText}}', true, '["customerName", "orderId", "orderDate", "totalAmount", "paymentMethod", "shippingAddress", "trackOrderUrl", "brandName", "primaryColor", "primaryDark", "copyrightText"]', '2026-12-16 18:10:25.717897', '2026-12-16 18:10:25.717897');
INSERT INTO public.emailtemplates (id, templatekey, templatename, subject, htmlbody, textbody, isactive, variables, createdat, updatedat) VALUES ('9d77b66a-3e38-4ce1-b35d-205895185292', 'order_delivered', 'Order Delivered', 'Your Order #{{orderId}} Has Been Delivered! - {{brandName}}', '<!DOCTYPE html>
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
</html>', 'Hello {{customerName}},

Great news! Your order has been successfully delivered.

Order ID: {{orderId}}
Delivered On: {{deliveryDate}}
Delivery Address: {{shippingAddress}}

We hope you enjoy your purchase! If you have any questions or concerns, please contact us.

Thank you for shopping with us!

{{copyrightText}}', true, '["customerName", "orderId", "deliveryDate", "shippingAddress", "shopUrl", "brandName", "primaryColor", "primaryDark", "copyrightText"]', '2026-12-16 18:10:25.718532', '2026-12-16 18:10:25.718532');

--
-- Data for Name: errorlogs; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: guestreturnotps; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: menuaccess; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: orderitems; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: paymentgateways; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: productcolors; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: productimages; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: productpromocodes; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: productsizes; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: producttypepresets; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.producttypepresets (id, presetkey, title, icon, description, pricingmode, unitlabel, optiontypes, attributes, displayorder, isactive, createdat, updatedat) VALUES ('fd00641b-717e-4ec3-a53c-989f300d103a', 'weight', 'By weight', 'bi-basket', 'Dry fruits, spices, grains — priced per kg', 'per_measure', 'kg', '[{"name": "Weight", "presets": ["250g", "500g", "1kg"], "inputType": "measure", "affectsPrice": true}]', '[]', 0, true, '2026-12-16 18:10:28.627629', '2026-12-16 18:10:28.627629');
INSERT INTO public.producttypepresets (id, presetkey, title, icon, description, pricingmode, unitlabel, optiontypes, attributes, displayorder, isactive, createdat, updatedat) VALUES ('2ce6d646-1e51-4ddf-987d-f8cf24b44abe', 'volume', 'By volume', 'bi-cup-straw', 'Milk, oil, juice — priced per litre', 'per_measure', 'litre', '[{"name": "Volume", "presets": ["500ml", "1litre"], "inputType": "measure", "affectsPrice": true}]', '[]', 1, true, '2026-12-16 18:10:28.627629', '2026-12-16 18:10:28.627629');
INSERT INTO public.producttypepresets (id, presetkey, title, icon, description, pricingmode, unitlabel, optiontypes, attributes, displayorder, isactive, createdat, updatedat) VALUES ('62f89aa0-72fa-4294-aeeb-58afc3f01660', 'apparel', 'Sizes & colours', 'bi-bag-heart', 'Clothing, footwear — pick size & colour', 'fixed', NULL, '[{"name": "Size", "presets": ["S", "M", "L", "XL"], "inputType": "list", "affectsPrice": false}, {"name": "Colour", "presets": [], "inputType": "swatch", "affectsPrice": false}]', '[]', 2, true, '2026-12-16 18:10:28.627629', '2026-12-16 18:10:28.627629');
INSERT INTO public.producttypepresets (id, presetkey, title, icon, description, pricingmode, unitlabel, optiontypes, attributes, displayorder, isactive, createdat, updatedat) VALUES ('21213798-7ace-435f-a35b-b23e01374bd0', 'single', 'Single product', 'bi-box-seam', 'One price, no options — books, gadgets', 'fixed', NULL, '[]', '[]', 3, true, '2026-12-16 18:10:28.627629', '2026-12-16 18:10:28.627629');

--
-- Data for Name: productvariants; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: returnrequestitems; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: returnrequests; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: shoppingcarts; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: sizechartrows; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: sizecharts; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: stocknotifications; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: superadminconfig; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.superadminconfig (id, passwordhash, lastaccessedat, failedattempts, islocked, lockoutendtime, createdat, updatedat, passwordplain) VALUES ('e832e057-b27f-43b7-9320-d9503e11b06b', '$2a$11$plE/QiuUSYna6d6uQDN6cO22.NaDvFEi/NvTNg/6KZuXLOqIW24d2', NULL, 0, false, NULL, '2026-12-16 18:10:24.076418', '2026-12-16 18:10:28.746835', NULL);

--
-- Data for Name: taxclasses; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.taxclasses (id, name, ratepercent, description, isactive, createdat, updatedat) VALUES ('0598abe2-9f5e-4446-b3de-d92f7125363f', 'GST 0%', 0.00, 'Exempt / nil-rated goods', true, '2026-12-16 18:10:25.920933', '2026-12-16 18:10:25.920933');
INSERT INTO public.taxclasses (id, name, ratepercent, description, isactive, createdat, updatedat) VALUES ('c4684514-e6ac-4d32-a40b-19f2d41f1d88', 'GST 5%', 5.00, 'Apparel under threshold, essentials', true, '2026-12-16 18:10:25.92556', '2026-12-16 18:10:25.92556');
INSERT INTO public.taxclasses (id, name, ratepercent, description, isactive, createdat, updatedat) VALUES ('5036078f-01a1-40de-af1e-409765b1ebcc', 'GST 12%', 12.00, 'Apparel above threshold, footwear under threshold', true, '2026-12-16 18:10:25.926265', '2026-12-16 18:10:25.926265');
INSERT INTO public.taxclasses (id, name, ratepercent, description, isactive, createdat, updatedat) VALUES ('12fdc297-151d-4332-81ce-29271c5de65c', 'GST 18%', 18.00, 'Standard rate (most goods/services)', true, '2026-12-16 18:10:25.926825', '2026-12-16 18:10:25.926825');
INSERT INTO public.taxclasses (id, name, ratepercent, description, isactive, createdat, updatedat) VALUES ('75d69bb6-68d6-4919-a395-c5ec59af9912', 'GST 28%', 28.00, 'Luxury / sin goods', true, '2026-12-16 18:10:25.927223', '2026-12-16 18:10:25.927223');

--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Name: claim_number_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.claim_number_seq', 1000, false);

--
-- Name: addresses addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT addresses_pkey PRIMARY KEY (id);

--
-- Name: adminalerts adminalerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.adminalerts
    ADD CONSTRAINT adminalerts_pkey PRIMARY KEY (id);

--
-- Name: auditlog auditlog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditlog
    ADD CONSTRAINT auditlog_pkey PRIMARY KEY (id);

--
-- Name: banners banners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_pkey PRIMARY KEY (id);

--
-- Name: bannersettings bannersettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bannersettings
    ADD CONSTRAINT bannersettings_pkey PRIMARY KEY (id);

--
-- Name: brandsettings brandsettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brandsettings
    ADD CONSTRAINT brandsettings_pkey PRIMARY KEY (id);

--
-- Name: cartitems cartitems_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cartitems
    ADD CONSTRAINT cartitems_pkey PRIMARY KEY (id);

--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

--
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);

--
-- Name: chatconversations chatconversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chatconversations
    ADD CONSTRAINT chatconversations_pkey PRIMARY KEY (id);

--
-- Name: chatmessages chatmessages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chatmessages
    ADD CONSTRAINT chatmessages_pkey PRIMARY KEY (id);

--
-- Name: claimearnings claimearnings_claimid_earningid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimearnings
    ADD CONSTRAINT claimearnings_claimid_earningid_key UNIQUE (claimid, earningid);

--
-- Name: claimearnings claimearnings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimearnings
    ADD CONSTRAINT claimearnings_pkey PRIMARY KEY (id);

--
-- Name: claimstatushistory claimstatushistory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimstatushistory
    ADD CONSTRAINT claimstatushistory_pkey PRIMARY KEY (id);

--
-- Name: contactmessages contactmessages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactmessages
    ADD CONSTRAINT contactmessages_pkey PRIMARY KEY (id);

--
-- Name: deliveryassignments deliveryassignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryassignments
    ADD CONSTRAINT deliveryassignments_pkey PRIMARY KEY (id);

--
-- Name: deliveryearnings deliveryearnings_deliveryassignmentid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_deliveryassignmentid_key UNIQUE (deliveryassignmentid);

--
-- Name: deliveryearnings deliveryearnings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_pkey PRIMARY KEY (id);

--
-- Name: deliveryearningsettings deliveryearningsettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearningsettings
    ADD CONSTRAINT deliveryearningsettings_pkey PRIMARY KEY (id);

--
-- Name: deliverystatushistory deliverystatushistory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliverystatushistory
    ADD CONSTRAINT deliverystatushistory_pkey PRIMARY KEY (id);

--
-- Name: earningclaims earningclaims_claimnumber_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.earningclaims
    ADD CONSTRAINT earningclaims_claimnumber_key UNIQUE (claimnumber);

--
-- Name: earningclaims earningclaims_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.earningclaims
    ADD CONSTRAINT earningclaims_pkey PRIMARY KEY (id);

--
-- Name: emaillogs emaillogs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.emaillogs
    ADD CONSTRAINT emaillogs_pkey PRIMARY KEY (id);

--
-- Name: emailservicesettings emailservicesettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.emailservicesettings
    ADD CONSTRAINT emailservicesettings_pkey PRIMARY KEY (id);

--
-- Name: emailtemplates emailtemplates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.emailtemplates
    ADD CONSTRAINT emailtemplates_pkey PRIMARY KEY (id);

--
-- Name: emailtemplates emailtemplates_templatekey_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.emailtemplates
    ADD CONSTRAINT emailtemplates_templatekey_key UNIQUE (templatekey);

--
-- Name: errorlogs errorlogs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.errorlogs
    ADD CONSTRAINT errorlogs_pkey PRIMARY KEY (id);

--
-- Name: guestreturnotps guestreturnotps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guestreturnotps
    ADD CONSTRAINT guestreturnotps_pkey PRIMARY KEY (id);

--
-- Name: menuaccess menuaccess_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menuaccess
    ADD CONSTRAINT menuaccess_pkey PRIMARY KEY (id);

--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

--
-- Name: orderitems orderitems_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orderitems
    ADD CONSTRAINT orderitems_pkey PRIMARY KEY (id);

--
-- Name: orders orders_ordernumber_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_ordernumber_key UNIQUE (ordernumber);

--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

--
-- Name: paymentgateways paymentgateways_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.paymentgateways
    ADD CONSTRAINT paymentgateways_pkey PRIMARY KEY (id);

--
-- Name: productcolors productcolors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productcolors
    ADD CONSTRAINT productcolors_pkey PRIMARY KEY (id);

--
-- Name: productimages productimages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productimages
    ADD CONSTRAINT productimages_pkey PRIMARY KEY (id);

--
-- Name: productpromocodes productpromocodes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productpromocodes
    ADD CONSTRAINT productpromocodes_pkey PRIMARY KEY (id);

--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

--
-- Name: products products_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sku_key UNIQUE (sku);

--
-- Name: products products_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);

--
-- Name: productsizes productsizes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productsizes
    ADD CONSTRAINT productsizes_pkey PRIMARY KEY (id);

--
-- Name: producttypepresets producttypepresets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producttypepresets
    ADD CONSTRAINT producttypepresets_pkey PRIMARY KEY (id);

--
-- Name: productvariants productvariants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productvariants
    ADD CONSTRAINT productvariants_pkey PRIMARY KEY (id);

--
-- Name: productvariants productvariants_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productvariants
    ADD CONSTRAINT productvariants_sku_key UNIQUE (sku);

--
-- Name: returnrequestitems returnrequestitems_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequestitems
    ADD CONSTRAINT returnrequestitems_pkey PRIMARY KEY (id);

--
-- Name: returnrequests returnrequests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequests
    ADD CONSTRAINT returnrequests_pkey PRIMARY KEY (id);

--
-- Name: returnrequests returnrequests_returnnumber_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequests
    ADD CONSTRAINT returnrequests_returnnumber_key UNIQUE (returnnumber);

--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);

--
-- Name: shoppingcarts shoppingcarts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shoppingcarts
    ADD CONSTRAINT shoppingcarts_pkey PRIMARY KEY (id);

--
-- Name: shoppingcarts shoppingcarts_userid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shoppingcarts
    ADD CONSTRAINT shoppingcarts_userid_key UNIQUE (userid);

--
-- Name: sizechartrows sizechartrows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sizechartrows
    ADD CONSTRAINT sizechartrows_pkey PRIMARY KEY (id);

--
-- Name: sizecharts sizecharts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sizecharts
    ADD CONSTRAINT sizecharts_pkey PRIMARY KEY (id);

--
-- Name: stocknotifications stocknotifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stocknotifications
    ADD CONSTRAINT stocknotifications_pkey PRIMARY KEY (id);

--
-- Name: superadminconfig superadminconfig_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.superadminconfig
    ADD CONSTRAINT superadminconfig_pkey PRIMARY KEY (id);

--
-- Name: taxclasses taxclasses_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.taxclasses
    ADD CONSTRAINT taxclasses_name_key UNIQUE (name);

--
-- Name: taxclasses taxclasses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.taxclasses
    ADD CONSTRAINT taxclasses_pkey PRIMARY KEY (id);

--
-- Name: deliveryassignments unique_order_assignment; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryassignments
    ADD CONSTRAINT unique_order_assignment UNIQUE (orderid);

--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);

--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

--
-- Name: idx_addresses_default; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_addresses_default ON public.addresses USING btree (userid, isdefault);

--
-- Name: idx_addresses_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_addresses_user ON public.addresses USING btree (userid);

--
-- Name: idx_banners_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_banners_active ON public.banners USING btree (isactive);

--
-- Name: idx_banners_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_banners_order ON public.banners USING btree (displayorder);

--
-- Name: idx_brand_settings_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brand_settings_active ON public.brandsettings USING btree (isactive);

--
-- Name: idx_cart_items_cart; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cart_items_cart ON public.cartitems USING btree (cartid);

--
-- Name: idx_cart_items_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cart_items_product ON public.cartitems USING btree (productid);

--
-- Name: idx_cart_items_size_color; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cart_items_size_color ON public.cartitems USING btree (size, color);

--
-- Name: idx_categories_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_active ON public.categories USING btree (isactive);

--
-- Name: idx_categories_display_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_display_order ON public.categories USING btree (displayorder);

--
-- Name: idx_categories_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_parent ON public.categories USING btree (parentcategoryid);

--
-- Name: idx_categories_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_slug ON public.categories USING btree (slug);

--
-- Name: idx_claim_earnings_claim; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_claim_earnings_claim ON public.claimearnings USING btree (claimid);

--
-- Name: idx_claim_history_claim; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_claim_history_claim ON public.claimstatushistory USING btree (claimid);

--
-- Name: idx_delivery_assignments_agent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_assignments_agent ON public.deliveryassignments USING btree (deliveryagentid);

--
-- Name: idx_delivery_assignments_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_assignments_created ON public.deliveryassignments USING btree (createdat DESC);

--
-- Name: idx_delivery_assignments_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_assignments_order ON public.deliveryassignments USING btree (orderid);

--
-- Name: idx_delivery_assignments_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_assignments_status ON public.deliveryassignments USING btree (status);

--
-- Name: idx_delivery_earnings_agent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_earnings_agent ON public.deliveryearnings USING btree (deliveryagentid);

--
-- Name: idx_delivery_earnings_claim; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_earnings_claim ON public.deliveryearnings USING btree (claimid);

--
-- Name: idx_delivery_earnings_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_earnings_created ON public.deliveryearnings USING btree (createdat);

--
-- Name: idx_delivery_earnings_paid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_earnings_paid ON public.deliveryearnings USING btree (ispaid);

--
-- Name: idx_delivery_history_agent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_history_agent ON public.deliverystatushistory USING btree (deliveryagentid);

--
-- Name: idx_delivery_history_assignment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_history_assignment ON public.deliverystatushistory USING btree (deliveryassignmentid);

--
-- Name: idx_delivery_history_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_history_created ON public.deliverystatushistory USING btree (createdat DESC);

--
-- Name: idx_delivery_history_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delivery_history_order ON public.deliverystatushistory USING btree (orderid);

--
-- Name: idx_earning_claims_agent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_earning_claims_agent ON public.earningclaims USING btree (deliveryagentid);

--
-- Name: idx_earning_claims_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_earning_claims_number ON public.earningclaims USING btree (claimnumber);

--
-- Name: idx_earning_claims_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_earning_claims_status ON public.earningclaims USING btree (status);

--
-- Name: idx_email_logs_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_logs_created ON public.emaillogs USING btree (createdat DESC);

--
-- Name: idx_email_logs_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_logs_recipient ON public.emaillogs USING btree (recipientemail);

--
-- Name: idx_email_logs_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_logs_status ON public.emaillogs USING btree (status);

--
-- Name: idx_email_logs_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_logs_type ON public.emaillogs USING btree (emailtype);

--
-- Name: idx_errorlogs_createdat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_createdat ON public.errorlogs USING btree (createdat DESC);

--
-- Name: idx_errorlogs_endpoint; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_endpoint ON public.errorlogs USING btree (endpoint);

--
-- Name: idx_errorlogs_errortype; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_errortype ON public.errorlogs USING btree (errortype);

--
-- Name: idx_errorlogs_isresolved; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_isresolved ON public.errorlogs USING btree (isresolved);

--
-- Name: idx_errorlogs_severity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_severity ON public.errorlogs USING btree (severity);

--
-- Name: idx_errorlogs_userid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_errorlogs_userid ON public.errorlogs USING btree (userid);

--
-- Name: idx_guest_return_otps_order_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_guest_return_otps_order_email ON public.guestreturnotps USING btree (orderid, email);

--
-- Name: idx_menu_access_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_menu_access_user_id ON public.menuaccess USING btree (userid);

--
-- Name: idx_menu_access_user_menu; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_menu_access_user_menu ON public.menuaccess USING btree (userid, menukey);

--
-- Name: idx_notifications_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_created_at ON public.notifications USING btree (createdat DESC);

--
-- Name: idx_notifications_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_type ON public.notifications USING btree (type);

--
-- Name: idx_notifications_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_unread ON public.notifications USING btree (userid, isread);

--
-- Name: idx_notifications_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user ON public.notifications USING btree (userid);

--
-- Name: idx_order_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_order ON public.orderitems USING btree (orderid);

--
-- Name: idx_order_items_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_product ON public.orderitems USING btree (productid);

--
-- Name: idx_orders_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_created_at ON public.orders USING btree (createdat DESC);

--
-- Name: idx_orders_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_customer ON public.orders USING btree (customerid);

--
-- Name: idx_orders_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_date ON public.orders USING btree (orderdate DESC);

--
-- Name: idx_orders_delivered_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_delivered_at ON public.orders USING btree (deliveredat);

--
-- Name: idx_orders_delivery_agent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_delivery_agent ON public.orders USING btree (deliveryagentid);

--
-- Name: idx_orders_delivery_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_delivery_status ON public.orders USING btree (deliverystatus);

--
-- Name: idx_orders_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_number ON public.orders USING btree (ordernumber);

--
-- Name: idx_orders_payment_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_payment_status ON public.orders USING btree (paymentstatus);

--
-- Name: idx_orders_shipped_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_shipped_at ON public.orders USING btree (shippedat);

--
-- Name: idx_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_status ON public.orders USING btree (status);

--
-- Name: idx_product_colors_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_colors_order ON public.productcolors USING btree (productid, displayorder);

--
-- Name: idx_product_colors_product_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_colors_product_id ON public.productcolors USING btree (productid);

--
-- Name: idx_product_images_display_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_images_display_order ON public.productimages USING btree (productid, displayorder);

--
-- Name: idx_product_images_primary; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_images_primary ON public.productimages USING btree (productid, isprimary);

--
-- Name: idx_product_images_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_images_product ON public.productimages USING btree (productid);

--
-- Name: idx_product_sizes_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_sizes_order ON public.productsizes USING btree (productid, displayorder);

--
-- Name: idx_product_sizes_product_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_sizes_product_id ON public.productsizes USING btree (productid);

--
-- Name: idx_product_variants_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_variants_active ON public.productvariants USING btree (isactive);

--
-- Name: idx_product_variants_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_variants_product ON public.productvariants USING btree (productid);

--
-- Name: idx_product_variants_sku; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_variants_sku ON public.productvariants USING btree (sku);

--
-- Name: idx_products_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_active ON public.products USING btree (isactive);

--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (categoryid);

--
-- Name: idx_products_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_created_at ON public.products USING btree (createdat DESC);

--
-- Name: idx_products_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_featured ON public.products USING btree (isfeatured);

--
-- Name: idx_products_price; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_price ON public.products USING btree (price);

--
-- Name: idx_products_sku; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_sku ON public.products USING btree (sku);

--
-- Name: idx_products_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_slug ON public.products USING btree (slug);

--
-- Name: idx_products_stock; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_stock ON public.products USING btree (stock);

--
-- Name: idx_products_taxclass; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_taxclass ON public.products USING btree (taxclassid);

--
-- Name: idx_return_request_items_order_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_request_items_order_item ON public.returnrequestitems USING btree (orderitemid);

--
-- Name: idx_return_request_items_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_request_items_request ON public.returnrequestitems USING btree (returnrequestid);

--
-- Name: idx_return_requests_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_requests_created_at ON public.returnrequests USING btree (createdat DESC);

--
-- Name: idx_return_requests_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_requests_customer ON public.returnrequests USING btree (customerid);

--
-- Name: idx_return_requests_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_requests_order ON public.returnrequests USING btree (orderid);

--
-- Name: idx_return_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_return_requests_status ON public.returnrequests USING btree (status);

--
-- Name: idx_reviews_approved; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_approved ON public.reviews USING btree (isapproved);

--
-- Name: idx_reviews_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_created_at ON public.reviews USING btree (createdat DESC);

--
-- Name: idx_reviews_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_product ON public.reviews USING btree (productid);

--
-- Name: idx_reviews_rating; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_rating ON public.reviews USING btree (rating);

--
-- Name: idx_reviews_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_user ON public.reviews USING btree (userid);

--
-- Name: idx_shopping_carts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shopping_carts_user ON public.shoppingcarts USING btree (userid);

--
-- Name: idx_taxclasses_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_taxclasses_active ON public.taxclasses USING btree (isactive);

--
-- Name: idx_users_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_active ON public.users USING btree (isactive);

--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email ON public.users USING btree (email);

--
-- Name: idx_users_otp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_otp ON public.users USING btree (email, otpcode) WHERE (otpcode IS NOT NULL);

--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);

--
-- Name: ix_auditlog_action; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_auditlog_action ON public.auditlog USING btree (action);

--
-- Name: ix_auditlog_createdat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_auditlog_createdat ON public.auditlog USING btree (createdat DESC);

--
-- Name: ix_auditlog_targetuser; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_auditlog_targetuser ON public.auditlog USING btree (targetuserid);

--
-- Name: ix_chatconv_lastmessageat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_chatconv_lastmessageat ON public.chatconversations USING btree (lastmessageat DESC NULLS LAST);

--
-- Name: ix_chatmsg_conversation_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_chatmsg_conversation_created ON public.chatmessages USING btree (conversationid, createdat);

--
-- Name: ix_contactmsg_createdat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contactmsg_createdat ON public.contactmessages USING btree (createdat DESC);

--
-- Name: ix_contactmsg_isread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contactmsg_isread ON public.contactmessages USING btree (isread) WHERE (isread = false);

--
-- Name: ix_productpromocodes_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_productpromocodes_product ON public.productpromocodes USING btree (productid);

--
-- Name: ix_products_sizechartid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_products_sizechartid ON public.products USING btree (sizechartid);

--
-- Name: ix_sizechartrows_chart; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_sizechartrows_chart ON public.sizechartrows USING btree (sizechartid, displayorder);

--
-- Name: ix_stocknotif_createdat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stocknotif_createdat ON public.stocknotifications USING btree (createdat DESC);

--
-- Name: ix_stocknotif_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stocknotif_pending ON public.stocknotifications USING btree (productid) WHERE (notifiedat IS NULL);

--
-- Name: ix_stocknotif_productid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_stocknotif_productid ON public.stocknotifications USING btree (productid);

--
-- Name: ux_chatconv_guest_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_chatconv_guest_active ON public.chatconversations USING btree (guesttoken) WHERE ((guesttoken IS NOT NULL) AND (isactive = true));

--
-- Name: ux_chatconv_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_chatconv_user_active ON public.chatconversations USING btree (userid) WHERE ((userid IS NOT NULL) AND (isactive = true));

--
-- Name: ux_paymentgateways_onedefault; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_paymentgateways_onedefault ON public.paymentgateways USING btree ((true)) WHERE (isdefault = true);

--
-- Name: ux_paymentgateways_providermode; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_paymentgateways_providermode ON public.paymentgateways USING btree (provider, mode);

--
-- Name: ux_productpromocodes_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_productpromocodes_code ON public.productpromocodes USING btree (lower((code)::text));

--
-- Name: ux_stocknotif_pending_product_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_stocknotif_pending_product_email ON public.stocknotifications USING btree (productid, lower((email)::text)) WHERE (notifiedat IS NULL);

--
-- Name: emailservicesettings trigger_email_settings_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_email_settings_updated BEFORE UPDATE ON public.emailservicesettings FOR EACH ROW EXECUTE FUNCTION public.update_email_settings_timestamp();

--
-- Name: emailtemplates trigger_email_templates_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_email_templates_updated BEFORE UPDATE ON public.emailtemplates FOR EACH ROW EXECUTE FUNCTION public.update_email_settings_timestamp();

--
-- Name: deliveryassignments trigger_update_delivery_assignment_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_update_delivery_assignment_updated_at BEFORE UPDATE ON public.deliveryassignments FOR EACH ROW EXECUTE FUNCTION public.update_delivery_assignment_updated_at();

--
-- Name: addresses update_addresses_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_addresses_updated_at BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: brandsettings update_brand_settings_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_brand_settings_updated_at BEFORE UPDATE ON public.brandsettings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: cartitems update_cart_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_cart_items_updated_at BEFORE UPDATE ON public.cartitems FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: categories update_categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: orders update_orders_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: productvariants update_product_variants_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON public.productvariants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: products update_products_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: returnrequests update_return_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_return_requests_updated_at BEFORE UPDATE ON public.returnrequests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: reviews update_reviews_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: shoppingcarts update_shopping_carts_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_shopping_carts_updated_at BEFORE UPDATE ON public.shoppingcarts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: superadminconfig update_superadmin_config_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_superadmin_config_updated_at BEFORE UPDATE ON public.superadminconfig FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: users update_users_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

--
-- Name: addresses addresses_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT addresses_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: cartitems cartitems_cartid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cartitems
    ADD CONSTRAINT cartitems_cartid_fkey FOREIGN KEY (cartid) REFERENCES public.shoppingcarts(id) ON DELETE CASCADE;

--
-- Name: cartitems cartitems_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cartitems
    ADD CONSTRAINT cartitems_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: cartitems cartitems_productvariantid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cartitems
    ADD CONSTRAINT cartitems_productvariantid_fkey FOREIGN KEY (productvariantid) REFERENCES public.productvariants(id) ON DELETE SET NULL;

--
-- Name: categories categories_parentcategoryid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parentcategoryid_fkey FOREIGN KEY (parentcategoryid) REFERENCES public.categories(id) ON DELETE SET NULL;

--
-- Name: chatmessages chatmessages_conversationid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chatmessages
    ADD CONSTRAINT chatmessages_conversationid_fkey FOREIGN KEY (conversationid) REFERENCES public.chatconversations(id) ON DELETE CASCADE;

--
-- Name: claimearnings claimearnings_claimid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimearnings
    ADD CONSTRAINT claimearnings_claimid_fkey FOREIGN KEY (claimid) REFERENCES public.earningclaims(id);

--
-- Name: claimearnings claimearnings_earningid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimearnings
    ADD CONSTRAINT claimearnings_earningid_fkey FOREIGN KEY (earningid) REFERENCES public.deliveryearnings(id);

--
-- Name: claimstatushistory claimstatushistory_changedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimstatushistory
    ADD CONSTRAINT claimstatushistory_changedby_fkey FOREIGN KEY (changedby) REFERENCES public.users(id);

--
-- Name: claimstatushistory claimstatushistory_claimid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claimstatushistory
    ADD CONSTRAINT claimstatushistory_claimid_fkey FOREIGN KEY (claimid) REFERENCES public.earningclaims(id);

--
-- Name: deliveryassignments deliveryassignments_assignedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryassignments
    ADD CONSTRAINT deliveryassignments_assignedby_fkey FOREIGN KEY (assignedby) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: deliveryassignments deliveryassignments_deliveryagentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryassignments
    ADD CONSTRAINT deliveryassignments_deliveryagentid_fkey FOREIGN KEY (deliveryagentid) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: deliveryassignments deliveryassignments_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryassignments
    ADD CONSTRAINT deliveryassignments_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: deliveryearnings deliveryearnings_claimid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_claimid_fkey FOREIGN KEY (claimid) REFERENCES public.earningclaims(id);

--
-- Name: deliveryearnings deliveryearnings_deliveryagentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_deliveryagentid_fkey FOREIGN KEY (deliveryagentid) REFERENCES public.users(id);

--
-- Name: deliveryearnings deliveryearnings_deliveryassignmentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_deliveryassignmentid_fkey FOREIGN KEY (deliveryassignmentid) REFERENCES public.deliveryassignments(id);

--
-- Name: deliveryearnings deliveryearnings_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearnings
    ADD CONSTRAINT deliveryearnings_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id);

--
-- Name: deliveryearningsettings deliveryearningsettings_updatedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveryearningsettings
    ADD CONSTRAINT deliveryearningsettings_updatedby_fkey FOREIGN KEY (updatedby) REFERENCES public.users(id);

--
-- Name: deliverystatushistory deliverystatushistory_createdby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliverystatushistory
    ADD CONSTRAINT deliverystatushistory_createdby_fkey FOREIGN KEY (createdby) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: deliverystatushistory deliverystatushistory_deliveryagentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliverystatushistory
    ADD CONSTRAINT deliverystatushistory_deliveryagentid_fkey FOREIGN KEY (deliveryagentid) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: deliverystatushistory deliverystatushistory_deliveryassignmentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliverystatushistory
    ADD CONSTRAINT deliverystatushistory_deliveryassignmentid_fkey FOREIGN KEY (deliveryassignmentid) REFERENCES public.deliveryassignments(id) ON DELETE CASCADE;

--
-- Name: deliverystatushistory deliverystatushistory_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliverystatushistory
    ADD CONSTRAINT deliverystatushistory_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: earningclaims earningclaims_approvedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.earningclaims
    ADD CONSTRAINT earningclaims_approvedby_fkey FOREIGN KEY (approvedby) REFERENCES public.users(id);

--
-- Name: earningclaims earningclaims_deliveryagentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.earningclaims
    ADD CONSTRAINT earningclaims_deliveryagentid_fkey FOREIGN KEY (deliveryagentid) REFERENCES public.users(id);

--
-- Name: earningclaims earningclaims_processedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.earningclaims
    ADD CONSTRAINT earningclaims_processedby_fkey FOREIGN KEY (processedby) REFERENCES public.users(id);

--
-- Name: guestreturnotps guestreturnotps_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guestreturnotps
    ADD CONSTRAINT guestreturnotps_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: menuaccess menuaccess_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menuaccess
    ADD CONSTRAINT menuaccess_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: notifications notifications_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: orderitems orderitems_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orderitems
    ADD CONSTRAINT orderitems_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: orderitems orderitems_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orderitems
    ADD CONSTRAINT orderitems_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE RESTRICT;

--
-- Name: orderitems orderitems_productvariantid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orderitems
    ADD CONSTRAINT orderitems_productvariantid_fkey FOREIGN KEY (productvariantid) REFERENCES public.productvariants(id) ON DELETE SET NULL;

--
-- Name: orders orders_customerid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customerid_fkey FOREIGN KEY (customerid) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: orders orders_deliveryagentid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_deliveryagentid_fkey FOREIGN KEY (deliveryagentid) REFERENCES public.users(id) ON DELETE SET NULL;

--
-- Name: orders orders_shippingaddressid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_shippingaddressid_fkey FOREIGN KEY (shippingaddressid) REFERENCES public.addresses(id) ON DELETE RESTRICT;

--
-- Name: productcolors productcolors_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productcolors
    ADD CONSTRAINT productcolors_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: productimages productimages_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productimages
    ADD CONSTRAINT productimages_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: productpromocodes productpromocodes_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productpromocodes
    ADD CONSTRAINT productpromocodes_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: products products_categoryid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_categoryid_fkey FOREIGN KEY (categoryid) REFERENCES public.categories(id) ON DELETE RESTRICT;

--
-- Name: products products_sizechartid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sizechartid_fkey FOREIGN KEY (sizechartid) REFERENCES public.sizecharts(id) ON DELETE SET NULL;

--
-- Name: products products_taxclassid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_taxclassid_fkey FOREIGN KEY (taxclassid) REFERENCES public.taxclasses(id) ON DELETE SET NULL;

--
-- Name: productsizes productsizes_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productsizes
    ADD CONSTRAINT productsizes_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: productvariants productvariants_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productvariants
    ADD CONSTRAINT productvariants_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: returnrequestitems returnrequestitems_orderitemid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequestitems
    ADD CONSTRAINT returnrequestitems_orderitemid_fkey FOREIGN KEY (orderitemid) REFERENCES public.orderitems(id) ON DELETE CASCADE;

--
-- Name: returnrequestitems returnrequestitems_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequestitems
    ADD CONSTRAINT returnrequestitems_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE RESTRICT;

--
-- Name: returnrequestitems returnrequestitems_returnrequestid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequestitems
    ADD CONSTRAINT returnrequestitems_returnrequestid_fkey FOREIGN KEY (returnrequestid) REFERENCES public.returnrequests(id) ON DELETE CASCADE;

--
-- Name: returnrequests returnrequests_customerid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequests
    ADD CONSTRAINT returnrequests_customerid_fkey FOREIGN KEY (customerid) REFERENCES public.users(id) ON DELETE RESTRICT;

--
-- Name: returnrequests returnrequests_orderid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequests
    ADD CONSTRAINT returnrequests_orderid_fkey FOREIGN KEY (orderid) REFERENCES public.orders(id) ON DELETE CASCADE;

--
-- Name: returnrequests returnrequests_processedby_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.returnrequests
    ADD CONSTRAINT returnrequests_processedby_fkey FOREIGN KEY (processedby) REFERENCES public.users(id) ON DELETE SET NULL;

--
-- Name: reviews reviews_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: reviews reviews_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: shoppingcarts shoppingcarts_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shoppingcarts
    ADD CONSTRAINT shoppingcarts_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: sizechartrows sizechartrows_sizechartid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sizechartrows
    ADD CONSTRAINT sizechartrows_sizechartid_fkey FOREIGN KEY (sizechartid) REFERENCES public.sizecharts(id) ON DELETE CASCADE;

--
-- Name: stocknotifications stocknotifications_productid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stocknotifications
    ADD CONSTRAINT stocknotifications_productid_fkey FOREIGN KEY (productid) REFERENCES public.products(id) ON DELETE CASCADE;

--
-- Name: stocknotifications stocknotifications_userid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stocknotifications
    ADD CONSTRAINT stocknotifications_userid_fkey FOREIGN KEY (userid) REFERENCES public.users(id) ON DELETE SET NULL;

--
-- PostgreSQL database dump complete
--


SELECT pg_catalog.set_config('search_path', '"$user", public', false);

-- Shop Design (also in 2026-12-16_AddStorefrontSettings.sql). Empty: the shop uses its built-in text.
CREATE TABLE public.storefrontsettings (
    id smallint DEFAULT 1 PRIMARY KEY CHECK (id = 1),
    content jsonb NOT NULL,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- WhatsApp and SMS (also in 2026-12-17_AddMessaging.sql). Off until the Super Admin turns them on.
-- One row. Keys and tokens are stored encrypted by the API.
CREATE TABLE IF NOT EXISTS MessagingSettings (
    Id                 SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (Id = 1),
    WhatsAppEnabled    BOOLEAN      NOT NULL DEFAULT FALSE,
    WhatsAppProvider   VARCHAR(20)  NOT NULL DEFAULT 'Meta',
    SmsEnabled         BOOLEAN      NOT NULL DEFAULT FALSE,
    SmsProvider        VARCHAR(20)  NOT NULL DEFAULT 'Msg91',
    OwnerNumbers       VARCHAR(500) NOT NULL DEFAULT '',
    CountryCode        VARCHAR(4)   NOT NULL DEFAULT '91',
    MetaPhoneNumberId  VARCHAR(50),
    MetaAccessToken    TEXT,
    TwilioAccountSid   VARCHAR(64),
    TwilioAuthToken    TEXT,
    TwilioWhatsAppFrom VARCHAR(20),
    TwilioSmsFrom      VARCHAR(40),
    Msg91AuthKey       TEXT,
    UpdatedAt          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MessagingSettings (Id) VALUES (1) ON CONFLICT (Id) DO NOTHING;

-- What is said, to whom, and over which channel.
CREATE TABLE IF NOT EXISTS MessageTemplates (
    Event            VARCHAR(40)  NOT NULL,
    Audience         VARCHAR(10)  NOT NULL CHECK (Audience IN ('customer', 'owner')),
    SortOrder        SMALLINT     NOT NULL DEFAULT 0,
    Text             TEXT         NOT NULL,
    WhatsAppOn       BOOLEAN      NOT NULL DEFAULT TRUE,
    SmsOn            BOOLEAN      NOT NULL DEFAULT TRUE,
    WhatsAppTemplate VARCHAR(200) NOT NULL DEFAULT '',
    WhatsAppLanguage VARCHAR(10)  NOT NULL DEFAULT 'en',
    SmsTemplateId    VARCHAR(100) NOT NULL DEFAULT '',
    UpdatedAt        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (Event, Audience)
);
INSERT INTO MessageTemplates (Event, Audience, SortOrder, WhatsAppOn, SmsOn, Text) VALUES
    ('order_placed',     'customer', 1, TRUE,  TRUE,  'Hi {{customer}}, thank you for your order {{order}} of {{amount}} at {{brand}}. We will message you when it is on its way.'),
    ('order_confirmed',  'customer', 2, FALSE, FALSE, 'Hi {{customer}}, your {{brand}} order {{order}} is confirmed and is being packed.'),
    ('order_shipped',    'customer', 3, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} is on its way to you.'),
    ('out_for_delivery', 'customer', 4, TRUE,  FALSE, 'Hi {{customer}}, your {{brand}} order {{order}} is out for delivery. Please keep your phone nearby.'),
    ('order_delivered',  'customer', 5, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} has been delivered. Thank you for shopping with us.'),
    ('order_cancelled',  'customer', 6, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} has been cancelled. Please contact us if you have a question.'),
    ('order_placed',     'owner',    1, TRUE,  TRUE,  'New order {{order}} for {{amount}} from {{customer}}, phone {{phone}}. Items: {{items}}. Payment: {{payment}}. Please open the admin to confirm it.'),
    ('order_delivered',  'owner',    2, FALSE, FALSE, 'Order {{order}} for {{amount}} was delivered to {{customer}} successfully.'),
    ('order_cancelled',  'owner',    3, TRUE,  FALSE, 'Order {{order}} for {{amount}} from {{customer}} was cancelled.'),
    ('return_requested', 'owner',    4, TRUE,  FALSE, 'A return was requested for order {{order}} by {{customer}}. Please open the admin to review it.')
ON CONFLICT (Event, Audience) DO NOTHING;

-- The queue and the history in one. A message waits here until it is sent, so a slow or
-- broken provider never holds up an order, and a restart loses nothing.
CREATE TABLE IF NOT EXISTS MessageLogs (
    Id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    Reference         VARCHAR(80),
    OrderNumber       VARCHAR(50),
    Event             VARCHAR(40)  NOT NULL,
    Audience          VARCHAR(10)  NOT NULL,
    Channel           VARCHAR(10)  NOT NULL,
    Recipient         VARCHAR(20)  NOT NULL,
    Text              TEXT         NOT NULL,
    Params            JSONB        NOT NULL DEFAULT '[]'::jsonb,
    Status            VARCHAR(10)  NOT NULL DEFAULT 'Queued',
    Provider          VARCHAR(20),
    ProviderMessageId VARCHAR(255),
    Error             TEXT,
    Attempts          SMALLINT     NOT NULL DEFAULT 0,
    NextAttemptAt     TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    CreatedAt         TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    SentAt            TIMESTAMP
);
-- The same update about the same order goes to a number once, whoever triggers it.
CREATE UNIQUE INDEX IF NOT EXISTS ux_messagelogs_once ON MessageLogs (Reference, Event, Audience, Channel, Recipient) WHERE Reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_messagelogs_waiting ON MessageLogs (NextAttemptAt) WHERE Status IN ('Queued', 'Sending');
CREATE INDEX IF NOT EXISTS ix_messagelogs_created ON MessageLogs (CreatedAt DESC);


-- Expense tracker (also in 2026-12-19_AddExpenseTracker.sql): expenses, suppliers, payments and advances.
CREATE TABLE IF NOT EXISTS ExpenseCategories (
    Id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    Name      VARCHAR(60) NOT NULL CHECK (length(btrim(Name)) > 0),
    CreatedAt TIMESTAMP   NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_expensecategories_name ON ExpenseCategories (LOWER(Name));

CREATE TABLE IF NOT EXISTS Suppliers (
    Id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    Name       VARCHAR(120) NOT NULL CHECK (length(btrim(Name)) > 0),
    Phone      VARCHAR(30),
    Email      VARCHAR(150),
    Gstin      VARCHAR(15),
    Address    VARCHAR(300),
    Note       VARCHAR(300),
    IsArchived BOOLEAN      NOT NULL DEFAULT FALSE,
    Version    INT          NOT NULL DEFAULT 1,
    CreatedAt  TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    UpdatedAt  TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_suppliers_name ON Suppliers (LOWER(Name)) WHERE NOT IsArchived;

CREATE TABLE IF NOT EXISTS Expenses (
    Id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    ExpenseDate    DATE          NOT NULL,
    CategoryId     UUID          NOT NULL REFERENCES ExpenseCategories (Id),
    SupplierId     UUID          REFERENCES Suppliers (Id),
    Amount         NUMERIC(12,2) NOT NULL CHECK (Amount > 0),
    Description    VARCHAR(300),                      -- remarks
    Reference      VARCHAR(60),                       -- supplier's bill / invoice number
    DueDate        DATE,                              -- pay by, when something is owed
    IdempotencyKey UUID          NOT NULL UNIQUE,     -- a double click saves one expense
    Version        INT           NOT NULL DEFAULT 1,
    CreatedBy      UUID,
    CreatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    UpdatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    VoidedAt       TIMESTAMP,
    VoidedBy       UUID,
    VoidReason     VARCHAR(300),
    CHECK ((VoidedAt IS NULL) = (VoidReason IS NULL))
);
CREATE INDEX IF NOT EXISTS ix_expenses_date ON Expenses (ExpenseDate DESC, CreatedAt DESC);
CREATE INDEX IF NOT EXISTS ix_expenses_supplier ON Expenses (SupplierId) WHERE SupplierId IS NOT NULL;

CREATE TABLE IF NOT EXISTS ExpensePayments (
    Id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    Kind           VARCHAR(10)   NOT NULL CHECK (Kind IN ('payment', 'advance')),
    ExpenseId      UUID          REFERENCES Expenses (Id),
    SupplierId     UUID          REFERENCES Suppliers (Id),
    Method         VARCHAR(10)   NOT NULL CHECK (Method IN ('cash', 'upi', 'bank', 'card', 'cheque', 'advance')),
    Amount         NUMERIC(12,2) NOT NULL CHECK (Amount > 0),
    PaidOn         DATE          NOT NULL,
    TransactionRef VARCHAR(60),                       -- UPI / bank reference, cheque number
    Note           VARCHAR(200),
    IdempotencyKey UUID          NOT NULL UNIQUE,
    CreatedBy      UUID,
    CreatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    VoidedAt       TIMESTAMP,
    VoidedBy       UUID,
    VoidReason     VARCHAR(300),
    CHECK (Kind <> 'payment' OR ExpenseId IS NOT NULL),
    CHECK (Kind <> 'advance' OR (ExpenseId IS NULL AND SupplierId IS NOT NULL AND Method <> 'advance')),
    CHECK (Method <> 'advance' OR SupplierId IS NOT NULL),
    CHECK ((VoidedAt IS NULL) = (VoidReason IS NULL))
);
CREATE INDEX IF NOT EXISTS ix_expensepayments_expense ON ExpensePayments (ExpenseId) WHERE ExpenseId IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_expensepayments_supplier ON ExpensePayments (SupplierId) WHERE SupplierId IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_expensepayments_paidon ON ExpensePayments (PaidOn);

-- Payments are a ledger: once written, only voiding may change them, and only once.
CREATE OR REPLACE FUNCTION expense_payment_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.Kind, NEW.ExpenseId, NEW.SupplierId, NEW.Method, NEW.Amount, NEW.PaidOn, NEW.TransactionRef, NEW.Note,
        NEW.IdempotencyKey, NEW.CreatedBy, NEW.CreatedAt)
       IS DISTINCT FROM (OLD.Kind, OLD.ExpenseId, OLD.SupplierId, OLD.Method, OLD.Amount, OLD.PaidOn, OLD.TransactionRef, OLD.Note,
        OLD.IdempotencyKey, OLD.CreatedBy, OLD.CreatedAt)
       OR OLD.VoidedAt IS NOT NULL THEN
        RAISE EXCEPTION 'Expense payments cannot be changed; void and record again';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS expensepayments_immutable ON ExpensePayments;
CREATE TRIGGER expensepayments_immutable BEFORE UPDATE ON ExpensePayments
    FOR EACH ROW EXECUTE FUNCTION expense_payment_immutable();


-- Counter sales (also in 2026-12-20_AddCounterSales.sql): orders billed at the store.
-- Where the order came from: 'Online' (the website) or 'Store' (billed at the counter).
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS Source VARCHAR(10) NOT NULL DEFAULT 'Online';
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_source_check') THEN
        ALTER TABLE Orders ADD CONSTRAINT orders_source_check CHECK (Source IN ('Online', 'Store'));
    END IF;
END $$;
-- The admin who billed it, the cash handed over (for the change on the bill), and a key that
-- makes a double click on "Complete sale" save one bill.
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS SoldBy UUID;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS AmountReceived NUMERIC(10,2);
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS SaleKey UUID;
CREATE UNIQUE INDEX IF NOT EXISTS ux_orders_salekey ON Orders (SaleKey) WHERE SaleKey IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_orders_source ON Orders (Source);


-- Cost prices and profit (also in 2026-12-20_AddProductCosts.sql).
CREATE TABLE IF NOT EXISTS ProductCosts (
    ProductId UUID          NOT NULL REFERENCES Products (Id) ON DELETE CASCADE,
    Pack      VARCHAR(50)   NOT NULL DEFAULT '',
    UnitCost  NUMERIC(10,2) NOT NULL CHECK (UnitCost >= 0),
    UpdatedBy UUID,
    UpdatedAt TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ProductId, Pack)
);

ALTER TABLE OrderItems ADD COLUMN IF NOT EXISTS UnitCost NUMERIC(10,2);

-- Every order line takes the cost of its product or pack at the moment it is sold,
-- whichever part of the app saves it (checkout, counter sale…).
CREATE OR REPLACE FUNCTION orderitem_cost() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.UnitCost IS NULL THEN
        SELECT c.UnitCost INTO NEW.UnitCost FROM ProductCosts c
         WHERE c.ProductId = NEW.ProductId AND c.Pack = COALESCE(btrim(NEW.Size), '');
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orderitems_cost ON OrderItems;
CREATE TRIGGER orderitems_cost BEFORE INSERT ON OrderItems
    FOR EACH ROW EXECUTE FUNCTION orderitem_cost();

-- Stock bought for sale. Categories named like it start as such; the admin can change it.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'expensecategories' AND column_name = 'isstockpurchase') THEN
        ALTER TABLE ExpenseCategories ADD COLUMN IsStockPurchase BOOLEAN NOT NULL DEFAULT FALSE;
        UPDATE ExpenseCategories SET IsStockPurchase = TRUE
         WHERE Name ~* '(stock|purchase|inventory|raw material|goods for sale)';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION expensecategory_stock() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.Name ~* '(stock|purchase|inventory|raw material|goods for sale)' THEN
        NEW.IsStockPurchase := TRUE;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS expensecategories_stock ON ExpenseCategories;
CREATE TRIGGER expensecategories_stock BEFORE INSERT ON ExpenseCategories
    FOR EACH ROW EXECUTE FUNCTION expensecategory_stock();


COMMIT;

-- Check: should show 54 tables
SELECT COUNT(*) AS tables_created FROM pg_tables WHERE schemaname = 'public';
