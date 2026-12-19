using Dapper;
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class MenuAccessRepo : IMenuAccess
    {
        private readonly DapperContext _context;

        // Static list of all available menus in the system
        private static readonly List<MenuDefinitionDto> AllMenus = new List<MenuDefinitionDto>
        {
            new MenuDefinitionDto { Key = "dashboard", Label = "Dashboard", Icon = "speedometer2", Route = "/dashboard", DisplayOrder = 1 },
            new MenuDefinitionDto { Key = "categories", Label = "Categories", Icon = "grid", Route = "/categories", DisplayOrder = 2 },
            new MenuDefinitionDto { Key = "tax-classes", Label = "Tax Classes", Icon = "percent", Route = "/tax-classes", DisplayOrder = 25 },
            new MenuDefinitionDto { Key = "products", Label = "Products", Icon = "box-seam", Route = "/products", DisplayOrder = 3 },
            new MenuDefinitionDto { Key = "orders", Label = "Orders", Icon = "cart3", Route = "/orders", DisplayOrder = 4 },
            new MenuDefinitionDto { Key = "counter-sale", Label = "Counter Sale", Icon = "shop-window", Route = "/counter-sale", DisplayOrder = 19 },
            new MenuDefinitionDto { Key = "delivery-management", Label = "Delivery", Icon = "truck", Route = "/delivery-management", DisplayOrder = 5 },
            new MenuDefinitionDto { Key = "reviews", Label = "Reviews", Icon = "star", Route = "/reviews", DisplayOrder = 6 },
            new MenuDefinitionDto { Key = "returns", Label = "Returns", Icon = "arrow-return-left", Route = "/returns", DisplayOrder = 16 },
            new MenuDefinitionDto { Key = "banners", Label = "Banners", Icon = "images", Route = "/banners", DisplayOrder = 7 },
            new MenuDefinitionDto { Key = "reports", Label = "Reports", Icon = "graph-up", Route = "/reports", DisplayOrder = 8 },
            new MenuDefinitionDto { Key = "expenses", Label = "Expenses", Icon = "wallet2", Route = "/expenses", DisplayOrder = 18 },
            new MenuDefinitionDto { Key = "notifications", Label = "Notifications", Icon = "bell", Route = "/notifications", DisplayOrder = 9 },
            new MenuDefinitionDto { Key = "users", Label = "Users", Icon = "people", Route = "/users", DisplayOrder = 10 },
            new MenuDefinitionDto { Key = "chat", Label = "Chat", Icon = "chat-dots", Route = "/chat", DisplayOrder = 11 },
            new MenuDefinitionDto { Key = "contact-messages", Label = "Contact Messages", Icon = "envelope-paper", Route = "/contact-messages", DisplayOrder = 12 },
            new MenuDefinitionDto { Key = "size-charts", Label = "Size Charts", Icon = "rulers", Route = "/size-charts", DisplayOrder = 13 },
            new MenuDefinitionDto { Key = "stock-notifications", Label = "Stock Alerts", Icon = "bell-fill", Route = "/stock-notifications", DisplayOrder = 14 },
            new MenuDefinitionDto { Key = "settings", Label = "Settings", Icon = "gear", Route = "/settings", DisplayOrder = 15 },
            new MenuDefinitionDto { Key = "shop-design", Label = "Shop Design", Icon = "palette", Route = "/shop-design", DisplayOrder = 17 }
        };

        public MenuAccessRepo(DapperContext context)
        {
            _context = context;
        }

        public Task<IEnumerable<MenuDefinitionDto>> GetAllMenuDefinitionsAsync()
        {
            return Task.FromResult<IEnumerable<MenuDefinitionDto>>(AllMenus);
        }

        public async Task<IEnumerable<MenuAccessItemDto>> GetUserMenuAccessAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            Console.WriteLine($"[DEBUG MenuAccessRepo] GetUserMenuAccessAsync called for userId: {userId}");

            // First check if user is SuperAdmin - they get all access
            // PostgreSQL returns lowercase column names
            var userSql = "SELECT Role FROM Users WHERE Id = @UserId";
            var userResult = await connection.QueryFirstOrDefaultAsync<dynamic>(userSql, new { UserId = userId });
            var role = userResult?.role as string;

            Console.WriteLine($"[DEBUG MenuAccessRepo] User role: {role ?? "NULL"}");

            if (role == "SuperAdmin")
            {
                Console.WriteLine("[DEBUG MenuAccessRepo] SuperAdmin detected - returning all menus with access");
                // SuperAdmin gets all menus
                return AllMenus.Select(m => new MenuAccessItemDto
                {
                    MenuKey = m.Key,
                    Label = m.Label,
                    Icon = m.Icon,
                    Route = m.Route,
                    HasAccess = true
                });
            }

            // Get user's menu access from database
            // PostgreSQL returns lowercase column names
            var sql = "SELECT MenuKey, HasAccess FROM MenuAccess WHERE UserId = @UserId";
            var accessList = await connection.QueryAsync<dynamic>(sql, new { UserId = userId });
            var accessDict = new Dictionary<string, bool>();
            foreach (var item in accessList)
            {
                string menuKey = item.menukey ?? "";
                bool hasAccess = item.hasaccess ?? false;
                accessDict[menuKey] = hasAccess;
                Console.WriteLine($"[DEBUG MenuAccessRepo] DB record - MenuKey: {menuKey}, HasAccess: {hasAccess}");
            }

            Console.WriteLine($"[DEBUG MenuAccessRepo] Found {accessDict.Count} menu access records in DB");

            // Map all menus with access status
            var result = AllMenus.Select(m => new MenuAccessItemDto
            {
                MenuKey = m.Key,
                Label = m.Label,
                Icon = m.Icon,
                Route = m.Route,
                HasAccess = accessDict.ContainsKey(m.Key) ? accessDict[m.Key] : false
            }).ToList();

            Console.WriteLine($"[DEBUG MenuAccessRepo] Returning {result.Count(r => r.HasAccess)} menus with access");

            return result;
        }

        public async Task<IEnumerable<UserMenuAccessDto>> GetAllUsersMenuAccessAsync()
        {
            using var connection = _context.CreateConnection();

            // Get all Admin users (not SuperAdmin or Customer)
            // Use LOWER() for case-insensitive comparison since PostgreSQL is case-sensitive
            var usersSql = @"
                SELECT Id, Email, FirstName, LastName, Role
                FROM Users
                WHERE LOWER(Role) = 'admin' AND IsActive = true
                ORDER BY FirstName, LastName";

            var users = await connection.QueryAsync<dynamic>(usersSql);

            var result = new List<UserMenuAccessDto>();

            foreach (var user in users)
            {
                // PostgreSQL returns lowercase column names
                Guid userId = user.id;
                string email = user.email ?? "";
                string firstName = user.firstname ?? "";
                string lastName = user.lastname ?? "";
                string role = user.role ?? "Admin";

                // Get menu access - if MenuAccess table doesn't exist, return all menus with access
                List<MenuAccessItemDto> menuAccess;
                try
                {
                    menuAccess = (await GetUserMenuAccessAsync(userId)).ToList();
                }
                catch
                {
                    // If MenuAccess table doesn't exist, give all access by default
                    menuAccess = AllMenus.Select(m => new MenuAccessItemDto
                    {
                        MenuKey = m.Key,
                        Label = m.Label,
                        Icon = m.Icon,
                        Route = m.Route,
                        HasAccess = true
                    }).ToList();
                }

                result.Add(new UserMenuAccessDto
                {
                    UserId = userId,
                    UserEmail = email,
                    UserName = $"{firstName} {lastName}",
                    Role = role,
                    MenuAccess = menuAccess
                });
            }

            return result;
        }

        public async Task<bool> UpdateUserMenuAccessAsync(Guid userId, List<MenuAccessUpdateItem> menuAccess)
        {
            using var connection = _context.CreateConnection();

            Console.WriteLine($"[DEBUG MenuAccessRepo] UpdateUserMenuAccessAsync called for userId: {userId}");
            Console.WriteLine($"[DEBUG MenuAccessRepo] Number of menu access items to update: {menuAccess?.Count ?? 0}");

            // Delete existing access records for this user
            var deleteSql = "DELETE FROM MenuAccess WHERE UserId = @UserId";
            var deletedCount = await connection.ExecuteAsync(deleteSql, new { UserId = userId });
            Console.WriteLine($"[DEBUG MenuAccessRepo] Deleted {deletedCount} existing records for user {userId}");

            // Insert new access records
            var insertSql = @"
                INSERT INTO MenuAccess (Id, UserId, MenuKey, HasAccess, CreatedAt, UpdatedAt)
                VALUES (@Id, @UserId, @MenuKey, @HasAccess, @CreatedAt, @UpdatedAt)";

            foreach (var item in menuAccess)
            {
                Console.WriteLine($"[DEBUG MenuAccessRepo] Inserting: MenuKey={item.MenuKey}, HasAccess={item.HasAccess}");
                await connection.ExecuteAsync(insertSql, new
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    item.MenuKey,
                    item.HasAccess,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
            }

            Console.WriteLine($"[DEBUG MenuAccessRepo] Successfully inserted {menuAccess.Count} records for user {userId}");
            return true;
        }

        public async Task<bool> InitializeUserMenuAccessAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            Console.WriteLine($"[DEBUG MenuAccessRepo] InitializeUserMenuAccessAsync called for userId: {userId}");

            // Check if user already has menu access records
            var checkSql = "SELECT COUNT(*) FROM MenuAccess WHERE UserId = @UserId";
            var count = await connection.ExecuteScalarAsync<int>(checkSql, new { UserId = userId });

            Console.WriteLine($"[DEBUG MenuAccessRepo] Existing menu access records count: {count}");

            if (count > 0)
            {
                Console.WriteLine($"[DEBUG MenuAccessRepo] User already has menu access records, skipping initialization");
                return true; // Already initialized
            }

            Console.WriteLine($"[DEBUG MenuAccessRepo] No existing records, initializing with default access for all menus");

            // Initialize with all menus having access (can be adjusted later)
            var insertSql = @"
                INSERT INTO MenuAccess (Id, UserId, MenuKey, HasAccess, CreatedAt, UpdatedAt)
                VALUES (@Id, @UserId, @MenuKey, @HasAccess, @CreatedAt, @UpdatedAt)";

            foreach (var menu in AllMenus)
            {
                await connection.ExecuteAsync(insertSql, new
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    MenuKey = menu.Key,
                    HasAccess = true, // Default to having access
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
            }

            Console.WriteLine($"[DEBUG MenuAccessRepo] Initialized {AllMenus.Count} menu access records with default access");
            return true;
        }
    }
}
