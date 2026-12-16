using ClothingBrand.API.Attributes;
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using Dapper;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class CustomersController : ApiControllerBase
    {
        private readonly DapperContext _context;
        private readonly ILogger<CustomersController> _logger;

        public CustomersController(DapperContext context, ILogger<CustomersController> logger)
        {
            _context = context;
            _logger = logger;
        }

        /// <summary>
        /// Get all customers with pagination and search
        /// </summary>
        [HttpGet]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAllCustomers(
            [FromQuery] string? search = null,
            [FromQuery] bool? isActive = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            try
            {
                using var connection = _context.CreateConnection();

                var whereConditions = new List<string> { "LOWER(Role) = 'customer'" };
                var parameters = new DynamicParameters();

                if (!string.IsNullOrWhiteSpace(search))
                {
                    whereConditions.Add("(LOWER(Email) LIKE @Search OR LOWER(FirstName) LIKE @Search OR LOWER(LastName) LIKE @Search OR PhoneNumber LIKE @Search)");
                    parameters.Add("Search", $"%{search.ToLower()}%");
                }

                if (isActive.HasValue)
                {
                    whereConditions.Add("IsActive = @IsActive");
                    parameters.Add("IsActive", isActive.Value);
                }

                var whereClause = string.Join(" AND ", whereConditions);

                // Get total count
                var countQuery = $"SELECT COUNT(*) FROM Users WHERE {whereClause}";
                var totalCount = await connection.ExecuteScalarAsync<int>(countQuery, parameters);

                // Get paginated results
                var offset = (page - 1) * pageSize;
                parameters.Add("Offset", offset);
                parameters.Add("PageSize", pageSize);

                var query = $@"
                    SELECT
                        Id, Email, FirstName, LastName, PhoneNumber,
                        IsActive, CreatedAt, UpdatedAt
                    FROM Users
                    WHERE {whereClause}
                    ORDER BY CreatedAt DESC
                    LIMIT @PageSize OFFSET @Offset";

                var customers = await connection.QueryAsync<CustomerDto>(query, parameters);

                return Ok(new
                {
                    success = true,
                    data = customers,
                    pagination = new
                    {
                        page,
                        pageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / pageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customers");
                return await LogErrorAndReturn(ex, "Error fetching customers");
            }
        }

        /// <summary>
        /// Get customer by ID
        /// </summary>
        [HttpGet("{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetCustomerById(Guid id)
        {
            try
            {
                using var connection = _context.CreateConnection();

                var query = @"
                    SELECT
                        Id, Email, FirstName, LastName, PhoneNumber,
                        IsActive, CreatedAt, UpdatedAt
                    FROM Users
                    WHERE Id = @Id AND LOWER(Role) = 'customer'";

                var customer = await connection.QueryFirstOrDefaultAsync<CustomerDto>(query, new { Id = id });

                if (customer == null)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                // Get customer's order history summary
                var orderQuery = @"
                    SELECT
                        COUNT(*) as TotalOrders,
                        COALESCE(SUM(TotalAmount), 0) as TotalSpent
                    FROM Orders
                    WHERE CustomerId = @CustomerId";

                var orderStats = await connection.QueryFirstOrDefaultAsync<OrderStatsDto>(orderQuery, new { CustomerId = id });

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        customer.Id,
                        customer.Email,
                        customer.FirstName,
                        customer.LastName,
                        customer.PhoneNumber,
                        customer.IsActive,
                        customer.CreatedAt,
                        customer.UpdatedAt,
                        totalOrders = orderStats?.TotalOrders ?? 0,
                        totalSpent = orderStats?.TotalSpent ?? 0m
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customer");
                return await LogErrorAndReturn(ex, "Error fetching customer");
            }
        }

        /// <summary>
        /// Get customer's orders
        /// </summary>
        [HttpGet("{id}/orders")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetCustomerOrders(Guid id, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                using var connection = _context.CreateConnection();

                // Verify customer exists
                var checkQuery = "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'customer'";
                var exists = await connection.ExecuteScalarAsync<int>(checkQuery, new { Id = id });

                if (exists == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                // Get total count
                var countQuery = "SELECT COUNT(*) FROM Orders WHERE CustomerId = @CustomerId";
                var totalCount = await connection.ExecuteScalarAsync<int>(countQuery, new { CustomerId = id });

                // Get paginated orders
                var offset = (page - 1) * pageSize;
                var query = @"
                    SELECT
                        o.Id, o.OrderNumber, o.TotalAmount, o.Status,
                        COALESCE(a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode, '') as ShippingAddress,
                        o.CreatedAt
                    FROM Orders o
                    LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                    WHERE o.CustomerId = @CustomerId
                    ORDER BY o.CreatedAt DESC
                    LIMIT @PageSize OFFSET @Offset";

                var orders = await connection.QueryAsync<CustomerOrderDto>(query, new { CustomerId = id, Offset = offset, PageSize = pageSize });

                return Ok(new
                {
                    success = true,
                    data = orders.Select(o => new {
                        id = o.Id,
                        orderNumber = o.OrderNumber,
                        totalAmount = o.TotalAmount,
                        status = o.Status,
                        shippingAddress = o.ShippingAddress,
                        createdAt = o.CreatedAt
                    }),
                    pagination = new
                    {
                        page,
                        pageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / pageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customer orders");
                return await LogErrorAndReturn(ex, "Error fetching orders");
            }
        }

        /// <summary>
        /// Soft delete (deactivate) customer - with safeguards for pending orders and order history
        /// </summary>
        [HttpDelete("{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> DeleteCustomer(Guid id)
        {
            try
            {
                using var connection = _context.CreateConnection();

                // Check if customer exists
                var customerExists = await connection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'customer'",
                    new { Id = id });

                if (customerExists == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                // Check for pending/active orders (Pending, Processing, Shipped)
                var pendingOrdersCount = await connection.ExecuteScalarAsync<int>(@"
                    SELECT COUNT(*)
                    FROM Orders
                    WHERE CustomerId = @CustomerId
                    AND Status IN ('Pending', 'Processing', 'Shipped')",
                    new { CustomerId = id });

                if (pendingOrdersCount > 0)
                {
                    _logger.LogWarning("Cannot deactivate customer {CustomerId}: has {Count} pending order(s)", id, pendingOrdersCount);
                    return BadRequest(new
                    {
                        success = false,
                        message = $"Cannot deactivate customer. There are {pendingOrdersCount} pending/active order(s). Please wait until all orders are completed or cancelled.",
                        pendingOrdersCount
                    });
                }

                // Check for any order history
                var totalOrdersCount = await connection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM Orders WHERE CustomerId = @CustomerId",
                    new { CustomerId = id });

                if (totalOrdersCount > 0)
                {
                    _logger.LogWarning("Cannot deactivate customer {CustomerId}: has {Count} order(s) in history", id, totalOrdersCount);
                    return BadRequest(new
                    {
                        success = false,
                        message = $"Cannot deactivate customer. This customer has placed {totalOrdersCount} order(s). Customers with order history cannot be deactivated to preserve order records.",
                        totalOrdersCount
                    });
                }

                // Safe to deactivate - no orders
                var query = @"
                    UPDATE Users
                    SET IsActive = false, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id AND LOWER(Role) = 'customer'";

                var rowsAffected = await connection.ExecuteAsync(query, new { Id = id, UpdatedAt = DateTime.UtcNow });

                _logger.LogInformation("Customer deactivated: {Id}", id);

                return Ok(new { success = true, message = "Customer deactivated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deactivating customer");
                return await LogErrorAndReturn(ex, "Error deactivating customer");
            }
        }

        /// <summary>
        /// Restore (reactivate) customer
        /// </summary>
        [HttpPost("{id}/restore")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> RestoreCustomer(Guid id)
        {
            try
            {
                using var connection = _context.CreateConnection();

                var query = @"
                    UPDATE Users
                    SET IsActive = true, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id AND LOWER(Role) = 'customer'";

                var rowsAffected = await connection.ExecuteAsync(query, new { Id = id, UpdatedAt = DateTime.UtcNow });

                if (rowsAffected == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                _logger.LogInformation("Customer restored: {Id}", id);

                return Ok(new { success = true, message = "Customer restored successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error restoring customer");
                return await LogErrorAndReturn(ex, "Error restoring customer");
            }
        }

        /// <summary>
        /// Permanently delete a customer. Blocked if they have any orders (to preserve
        /// order history); otherwise cascade-deletes their addresses, cart, reviews,
        /// notifications, etc. via FK rules.
        /// </summary>
        [HttpDelete("{id}/permanent")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> PermanentlyDeleteCustomer(Guid id)
        {
            try
            {
                using var connection = _context.CreateConnection();

                var exists = await connection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'customer'",
                    new { Id = id });
                if (exists == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                var orderCount = await connection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM Orders WHERE CustomerId = @Id",
                    new { Id = id });
                if (orderCount > 0)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = $"Cannot permanently delete — this customer has {orderCount} order(s) on record. Deactivate them instead to preserve order history."
                    });
                }

                var rows = await connection.ExecuteAsync(
                    "DELETE FROM Users WHERE Id = @Id AND LOWER(Role) = 'customer'",
                    new { Id = id });

                if (rows == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                _logger.LogInformation("Customer permanently deleted: {Id}", id);
                return Ok(new { success = true, message = "Customer permanently deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error permanently deleting customer");
                return await LogErrorAndReturn(ex, "Error deleting customer");
            }
        }

        /// <summary>
        /// Get customer statistics
        /// </summary>
        [HttpGet("stats")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetCustomerStats()
        {
            try
            {
                using var connection = _context.CreateConnection();

                var query = @"
                    SELECT
                        COUNT(*) as TotalCustomers,
                        COUNT(*) FILTER (WHERE IsActive = true) as ActiveCustomers,
                        COUNT(*) FILTER (WHERE IsActive = false) as InactiveCustomers,
                        COUNT(*) FILTER (WHERE CreatedAt >= CURRENT_DATE - INTERVAL '30 days') as NewCustomersLast30Days
                    FROM Users
                    WHERE LOWER(Role) = 'customer'";

                var stats = await connection.QueryFirstOrDefaultAsync<CustomerStatsDto>(query);

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        totalCustomers = stats?.TotalCustomers ?? 0,
                        activeCustomers = stats?.ActiveCustomers ?? 0,
                        inactiveCustomers = stats?.InactiveCustomers ?? 0,
                        newCustomersLast30Days = stats?.NewCustomersLast30Days ?? 0
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customer stats");
                return await LogErrorAndReturn(ex, "Error fetching stats");
            }
        }
    }

    // DTO for customer data
    public class CustomerDto
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    // DTO for order statistics
    public class OrderStatsDto
    {
        public int TotalOrders { get; set; }
        public decimal TotalSpent { get; set; }
    }

    // DTO for customer statistics
    public class CustomerStatsDto
    {
        public int TotalCustomers { get; set; }
        public int ActiveCustomers { get; set; }
        public int InactiveCustomers { get; set; }
        public int NewCustomersLast30Days { get; set; }
    }

    // DTO for customer orders
    public class CustomerOrderDto
    {
        public Guid Id { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public decimal TotalAmount { get; set; }
        public string Status { get; set; } = string.Empty;
        public string ShippingAddress { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }
}
