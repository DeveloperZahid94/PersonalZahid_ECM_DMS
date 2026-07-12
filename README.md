# E-Commerce Clothing Brand Platform

> Full-stack e-commerce platform using .NET Core 8, Angular 18, PostgreSQL with Database-First approach and Dapper + Stored Procedures

---

## 📋 Project Overview

Professional e-commerce platform for a clothing brand with admin panel for product/order management and customer-facing storefront with shopping cart and checkout.

**Budget:** ₹40,000
**Timeline:** 25 working days
**Delivery:** Production-ready, mobile-responsive web application

---

## 🎯 Technology Stack

| Component | Technology | Reason |
|-----------|-----------|---------|
| **Backend** | .NET Core 8 Web API | Enterprise-grade, high performance |
| **Data Access** | Dapper | Lightweight, fast, full SQL control |
| **Database** | PostgreSQL | Free, powerful, enterprise-grade |
| **Complex Queries** | Stored Procedures | Pre-compiled, optimized performance |
| **Frontend** | Angular 18 | Modern, scalable SPA framework |
| **UI Library** | Angular Material + Tailwind | Professional components + utility CSS |
| **State Management** | NgRx | Predictable state container |
| **Authentication** | JWT | Stateless, secure tokens |
| **Payment** | Razorpay | Indian market support |

---

## 📚 Documentation Structure

### 1. **[QUICK_START_GUIDE.md](QUICK_START_GUIDE.md)** - Start Here! ⭐
   - 30-minute setup instructions
   - Prerequisites checklist
   - Database, Backend, Frontend setup
   - Configuration files
   - Troubleshooting guide

### 2. **[PROJECT_PLAN.md](PROJECT_PLAN.md)** - Complete Development Plan
   - Detailed 25-day phase breakdown
   - All features with checklists
   - Database schema with full SQL
   - 8+ Stored procedures for complex operations
   - Repository implementation examples
   - API controller examples
   - Angular component structure

### 3. **[IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md)** - Architecture Overview
   - Why Database-First approach?
   - When to use Stored Procedures vs Raw SQL?
   - Architecture layers explained
   - Project structure
   - Performance optimizations
   - Security features
   - Deployment strategy

### 4. **[Database/01_CreateTables.sql](Database/01_CreateTables.sql)** - Complete Schema
   - All 10 tables with constraints
   - Indexes for performance
   - Foreign key relationships
   - Triggers for auto-updates
   - Ready to execute script

---

## 🚀 Quick Start (5 Minutes)

### Prerequisites
```bash
✅ .NET 8 SDK
✅ Node.js 18+
✅ PostgreSQL 15+
✅ Visual Studio Code
```

### Setup
```bash
# 1. Database
createdb ClothingBrandDB
psql -d ClothingBrandDB -f Database/01_CreateTables.sql

# 2. Backend
dotnet new sln -n ClothingBrand
dotnet new webapi -n ClothingBrand.API
# ... (see QUICK_START_GUIDE.md for complete steps)

# 3. Frontend
ng new clothing-brand-frontend --standalone
cd clothing-brand-frontend
npm install
```

**Full setup instructions:** [QUICK_START_GUIDE.md](QUICK_START_GUIDE.md)

---

## 🏗️ Architecture Highlights

### Database-First Approach
```
Database Schema (PostgreSQL)
    ↓
Stored Procedures (Complex Operations)
    ↓
Dapper (Data Access)
    ↓
.NET Core API (Business Logic)
    ↓
Angular Frontend (UI)
```

### Why This Stack?

#### ✅ Performance
- **Stored Procedures**: Pre-compiled by PostgreSQL, faster than dynamic SQL
- **Dapper**: Minimal overhead, direct SQL execution
- **Indexes**: Optimized database queries

#### ✅ Maintainability
- **Separation of Concerns**: Database logic in SPs, business logic in C#
- **Type Safety**: C# models match database tables exactly
- **Clear Structure**: Clean Architecture with distinct layers

#### ✅ Scalability
- **Database-Level Optimization**: Complex queries optimized at DB level
- **Stateless API**: Easy horizontal scaling
- **CDN Ready**: Static assets can be served from CDN

---

## 📊 Database Schema (10 Tables)

1. **Users** - Customer and admin accounts
2. **Categories** - Product categories (hierarchical)
3. **Products** - Product catalog
4. **ProductImages** - Multiple images per product
5. **ProductVariants** - Sizes, colors, SKUs
6. **Addresses** - Customer shipping addresses
7. **Orders** - Order header information
8. **OrderItems** - Order line items (products ordered)
9. **ShoppingCarts** - Active shopping carts
10. **CartItems** - Items in shopping carts

**Full schema:** [Database/01_CreateTables.sql](Database/01_CreateTables.sql)

---

## 🔧 Key Stored Procedures

### Product Operations
- `sp_GetProductListing` - Advanced filtering, sorting, pagination
- `sp_GetLowStockProducts` - Inventory alerts

### Order Operations
- `sp_CreateOrder` - Atomic order creation with stock updates
- `sp_GetOrderDetails` - Complete order with all related data
- `sp_GetCustomerOrderHistory` - Customer's order history

### Reporting & Analytics
- `sp_GetSalesReport` - Sales by day/week/month
- `sp_GetTopSellingProducts` - Best sellers with revenue
- `sp_GetDashboardStats` - Real-time admin dashboard stats

**Complete implementation:** [PROJECT_PLAN.md](PROJECT_PLAN.md#stored-procedures-for-complex-operations)

---

## 🎨 Features

### Admin Panel
✅ Product management (CRUD with image upload)
✅ Category management (hierarchical)
✅ Order management with status updates
✅ Customer database view
✅ Sales reports and analytics
✅ Dashboard with real-time statistics
✅ Low stock alerts
✅ Bulk operations

### Customer Website
✅ Product catalog with advanced filtering
✅ Product detail pages with image gallery
✅ Product variants (size, color selection)
✅ Shopping cart with persistence
✅ Secure checkout process
✅ Payment gateway integration (Razorpay)
✅ Order history and tracking
✅ User profile management
✅ Multiple shipping addresses
✅ About Us and Contact pages
✅ Mobile-responsive design

### Technical Features
✅ JWT authentication with refresh tokens
✅ Role-based authorization
✅ Password hashing (bcrypt)
✅ SQL injection prevention
✅ XSS/CSRF protection
✅ Image optimization
✅ SEO-friendly URLs
✅ SSL/HTTPS ready
✅ PWA capabilities
✅ Real-time notifications

---

## 📁 Project Structure

```
/ClothingBrand
├── README.md                           # This file
├── PROJECT_PLAN.md                     # Complete development plan
├── IMPLEMENTATION_SUMMARY.md           # Architecture overview
├── QUICK_START_GUIDE.md               # Setup instructions
│
├── /Database
│   ├── 01_CreateTables.sql            # ✅ Complete schema
│   ├── 02_CreateStoredProcedures.sql  # To be created
│   ├── 03_SeedData.sql                # To be created
│   └── README.md                      # To be created
│
├── /Backend                           # .NET Core 8 solution
│   ├── ClothingBrand.API              # Controllers, middleware
│   ├── ClothingBrand.Application      # Business logic, DTOs
│   ├── ClothingBrand.Domain           # Entities (POCOs)
│   ├── ClothingBrand.Infrastructure   # Dapper repositories
│   └── ClothingBrand.Shared           # Common utilities
│
└── /Frontend                          # Angular 18 application
    └── clothing-brand-frontend
        ├── /src/app
        │   ├── /admin                 # Admin panel
        │   ├── /customer              # Customer website
        │   ├── /shared                # Shared components
        │   └── /core                  # Services, guards
        └── /assets
```

---

## 🎯 Development Phases (25 Days)

| Phase | Duration | Focus |
|-------|----------|-------|
| **Phase 1** | Days 1-2 | Database & Project Setup |
| **Phase 2** | Days 3-4 | Authentication & Authorization |
| **Phase 3** | Days 5-8 | Admin Panel - Product Management |
| **Phase 4** | Days 9-14 | Customer Frontend |
| **Phase 5** | Days 15-18 | Shopping Cart & Checkout |
| **Phase 6** | Days 19-21 | Order Management |
| **Phase 7** | Days 22-23 | Customer Profiles |
| **Phase 8** | Day 24 | Performance Optimization |
| **Phase 9** | Day 25 | Testing & Bug Fixes |
| **Phase 10** | Days 26-27 | Deployment |

**Detailed breakdown:** [PROJECT_PLAN.md](PROJECT_PLAN.md#development-phases)

---

## 🔐 Security Features

### Backend Security
- JWT authentication with HttpOnly cookies
- Password hashing with bcrypt (min 10 rounds)
- SQL injection prevention (parameterized queries)
- CORS configuration
- Rate limiting on sensitive endpoints
- Input validation with FluentValidation
- Role-based authorization

### Frontend Security
- Auth guards on protected routes
- XSS protection (Angular built-in)
- CSRF tokens
- Secure token storage
- HTTP interceptors for auth headers

---

## 🚀 Deployment

### Recommended Hosting (Production)
- **Database**: Azure Database for PostgreSQL ($30-50/month)
- **Backend**: Azure App Service B1 ($10-15/month)
- **Frontend**: Azure Static Web Apps (Free or $9/month)
- **Images**: Azure Blob Storage ($5-10/month)

**Total:** ~$50-80/month for production

### Budget Hosting (Development)
- **Database**: ElephantSQL free tier
- **Backend**: Render free tier
- **Frontend**: Vercel free tier
- **Images**: Cloudinary free tier

**Total:** $0/month for development

**Complete deployment guide:** [PROJECT_PLAN.md](PROJECT_PLAN.md#deployment--launch)

---

## 📈 Performance Targets

- ⚡ Page load time: < 3 seconds
- ⚡ API response time: < 500ms
- ⚡ Database query time: < 100ms (with indexes)
- ⚡ Lighthouse score: > 90
- ⚡ First Contentful Paint: < 1.5s

---

## 🧪 Testing Strategy

### Backend Testing
- Unit tests for repositories and services
- Integration tests for APIs
- Stored procedure testing with sample data

### Frontend Testing
- Component unit tests (Jasmine/Karma)
- E2E tests for critical flows (Cypress)
- Mobile responsiveness testing

### User Acceptance Testing
- Admin panel functionality
- Customer shopping flow
- Payment processing
- Order management

---

## 📞 Support

For questions or issues during development:

1. Check **[QUICK_START_GUIDE.md](QUICK_START_GUIDE.md)** for setup issues
2. Review **[PROJECT_PLAN.md](PROJECT_PLAN.md)** for implementation details
3. See **[IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md)** for architecture decisions

---

## 🎓 Learning Resources

### .NET Core & Dapper
- [.NET Documentation](https://docs.microsoft.com/dotnet)
- [Dapper Tutorial](https://github.com/DapperLib/Dapper)
- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)

### Angular
- [Angular Documentation](https://angular.io/docs)
- [NgRx Documentation](https://ngrx.io/docs)
- [Angular Material](https://material.angular.io)

### PostgreSQL
- [PostgreSQL Documentation](https://www.postgresql.org/docs)
- [Stored Procedures Guide](https://www.postgresql.org/docs/current/plpgsql.html)

---

## 📱 Application User Guide (Step-by-Step)

This section explains how to use the application in plain English - no technical knowledge required.

---

### 🛒 Customer Flow (Shop)

**How to browse and shop:**

1. **Visit the Shop**
   - Open the website and you'll see the Shop page with all products
   - Browse products by scrolling through the catalog

2. **Filter & Search Products**
   - Use the category filter on the left to narrow down products
   - Use the search bar to find specific items
   - Sort products by price, name, or newest arrivals

3. **View Product Details**
   - Click on any product card to see full details
   - View multiple product images
   - Select size and color options
   - Read product description and specifications

4. **Add to Cart**
   - Choose your preferred size/color
   - Click "Add to Cart" button
   - The cart icon in the header will show item count

5. **View Your Cart**
   - Click the cart icon in the header
   - Review all items you've added
   - Change quantities or remove items
   - See the total price

6. **Create Account / Login**
   - Click "Login" in the header
   - New users: Click "Register" and fill in your details
   - Existing users: Enter email and password to login

7. **Checkout Process**
   - From cart, click "Proceed to Checkout"
   - Add or select a shipping address
   - Review your order summary
   - Choose payment method
   - Complete payment through Razorpay
   - Receive order confirmation

8. **Track Your Orders**
   - Login to your account
   - Go to "My Orders" from user menu
   - View order status and details
   - Track delivery progress

---

### 👔 Admin Flow (Store Management)

**How to manage your store:**

1. **Admin Login**
   - Go to `/auth/login`
   - Enter your admin email and password
   - You'll be redirected to the Admin Dashboard

2. **Dashboard Overview**
   - View total orders, revenue, and products at a glance
   - See recent orders
   - Check low stock alerts
   - View sales statistics

3. **Manage Categories**
   - Go to "Categories" from sidebar
   - Create new categories with name and image
   - Edit existing categories
   - Set parent category for sub-categories
   - Toggle category active/inactive status

4. **Manage Products**
   - Go to "Products" from sidebar
   - Click "Add Product" to create new product
   - Fill in product name, description, price
   - Select category
   - Upload product images (multiple allowed)
   - Add product variants (sizes, colors, stock)
   - Set product as active/featured
   - Edit or delete existing products

5. **Manage Orders**
   - Go to "Orders" from sidebar
   - View all customer orders
   - Filter by status (Pending, Processing, Shipped, Delivered)
   - Click on order to view details
   - Update order status
   - View customer shipping address
   - Print order invoice

6. **View Reviews**
   - Go to "Reviews" from sidebar
   - See all product reviews from customers
   - Approve or reject reviews
   - Respond to customer feedback

7. **View Reports**
   - Go to "Reports" from sidebar
   - View sales reports by date range
   - See top-selling products
   - Analyze revenue trends
   - Export reports if needed

8. **Manage Notifications**
   - Go to "Notifications" from sidebar
   - View new order notifications
   - See low stock alerts
   - Mark notifications as read

---

### 🔐 SuperAdmin Flow (Brand Customization)

**How to customize your brand (White-Label Settings):**

> **Note:** SuperAdmin is a hidden panel for brand owners only. There is no visible link - access it directly via URL.

1. **Access SuperAdmin**
   - Go to `/super-admin` in your browser
   - You'll see the login page

2. **First-Time Setup**
   - Click "First-time Setup" button
   - This sets the default password: `SuperAdmin@123`
   - Now you can login

3. **Login to SuperAdmin**
   - Enter password: `SuperAdmin@123` (or your custom password)
   - Click "Login"
   - You'll see the SuperAdmin Dashboard

4. **SuperAdmin Dashboard**
   - View available options:
     - Brand Settings
     - Database Monitor
     - Change Password
     - Quick links to Admin/Shop

5. **Customize Brand Settings**
   - Click "Brand Settings" card
   - **Brand Identity:**
     - Change brand name (appears everywhere)
     - Add brand tagline
     - Upload brand logo (appears in header/sidebar)
     - Upload favicon (browser tab icon)
   - **Theme Colors:**
     - Primary color (main brand color)
     - Secondary color
     - Accent color
     - Button colors
     - Success/Danger/Warning colors
   - **Layout Colors:**
     - Sidebar background and text colors
     - Header background color
     - Page background color
   - **Typography:**
     - Select font family
   - **Footer Settings:**
     - Footer text
     - Copyright text
     - Support email and phone
   - **Features:**
     - Show/hide social login
     - Show/hide "Powered By" text
   - Click "Save Settings" when done
   - Changes apply immediately to entire app

6. **Live Preview**
   - On the Brand Settings page, you can see a live preview
   - Preview shows how Admin sidebar and buttons will look
   - Test your color combinations before saving

7. **Database Monitor**
   - Click "Database Monitor" card
   - **View Database Health:**
     - Database status (Healthy/Error)
     - Database size
     - Number of tables
     - Active connections
   - **View Tables:**
     - See all database tables on the left
     - Click any table to auto-generate a SELECT query
   - **Run Queries:**
     - Type SQL queries in the editor
     - Only SELECT and UPDATE allowed (for safety)
     - DELETE, DROP, etc. are blocked
     - Click "Execute Query" to run
     - View results in the table below
   - **Use Cases:**
     - Check customer data
     - View order details
     - Update product prices in bulk
     - Monitor database health

8. **Error Logs Monitor**
   - Click "Error Logs" card
   - **Summary Dashboard:**
     - Total errors count
     - Today's errors
     - Unresolved errors
     - Critical errors needing attention
   - **Filter Errors:**
     - By severity (Critical, Error, Warning, Info)
     - By status (Resolved/Unresolved)
     - By error type or endpoint
   - **View Error Details:**
     - Click any error to see full details
     - View stack trace
     - See request body (sanitized)
     - Check user and IP information
   - **Manage Errors:**
     - Mark errors as resolved
     - Delete individual errors
     - Clear old logs (by days)
   - **Automatic Logging:**
     - All API errors are automatically captured
     - Includes endpoint, user, IP, and request details
     - Sensitive data (passwords) is redacted

9. **Change SuperAdmin Password**
   - Click "Change Password" card
   - Enter current password
   - Enter new password (min 8 characters)
   - Confirm new password
   - Click "Change Password"

10. **Logout**
    - Click "Logout" button in header
    - You'll be redirected to login page

---

### 🔗 Quick URLs Reference

| Page | URL |
|------|-----|
| Shop Home | `/shop` |
| Product Details | `/shop/product/{id}` |
| Cart | `/shop/cart` |
| Checkout | `/shop/checkout` |
| Customer Login | `/auth/login` |
| Customer Register | `/auth/register` |
| Admin Dashboard | `/dashboard` |
| Admin Categories | `/categories` |
| Admin Products | `/products` |
| Admin Orders | `/orders` |
| SuperAdmin Login | `/super-admin/login` |
| SuperAdmin Dashboard | `/super-admin/dashboard` |
| Brand Settings | `/super-admin/brand-settings` |
| Database Monitor | `/super-admin/database` |
| Error Logs | `/super-admin/error-logs` |

---

### 💡 Tips

- **For Customers:** Create an account to save your cart and track orders
- **For Admins:** Check dashboard daily for new orders and low stock alerts
- **For SuperAdmin:** Always change the default password after first setup
- **Theme Changes:** After changing brand settings, refresh the page to see all updates

---

## ✅ Current Status

- [x] Project documentation created
- [x] Technology stack finalized
- [x] Database schema designed (10 tables)
- [x] Database script created (01_CreateTables.sql)
- [x] Stored procedures designed (8+ procedures)
- [x] .NET architecture planned
- [x] Angular structure planned
- [x] Customer shop flow implemented
- [x] Admin panel implemented
- [x] SuperAdmin white-label module implemented
- [x] Database monitor implemented
- [x] Error logging system implemented
- [ ] **Next:** Payment integration testing
- [ ] **Next:** Production deployment

---

## 🎉 Ready to Start!

Follow the **[QUICK_START_GUIDE.md](QUICK_START_GUIDE.md)** to set up your development environment and start building!

---

## 📝 License

This project is developed for Mr. Nitesh as per the proposal dated January 13, 2026.

---

**Let's build something amazing! 🚀**
