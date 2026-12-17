using ClothingBrand.API.Data;
using ClothingBrand.API.DomainModels;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class DeliveryRepo : IDelivery
    {
        private readonly DapperContext _context;
        private readonly INotification _notificationService;
        private readonly IEmailService _emailService;
        private readonly IMessaging _messaging;
        private readonly ILogger<DeliveryRepo> _logger;

        public DeliveryRepo(DapperContext context, INotification notificationService, IEmailService emailService, IMessaging messaging, ILogger<DeliveryRepo> logger)
        {
            _context = context;
            _notificationService = notificationService;
            _emailService = emailService;
            _messaging = messaging;
            _logger = logger;
        }

        // =====================================================
        // Assignment Operations
        // =====================================================

        public async Task<DeliveryAssignmentDto?> GetAssignmentByIdAsync(Guid assignmentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                    da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                    da.Notes, da.CreatedAt, da.UpdatedAt,
                    o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate,
                    COALESCE(addr.FullName || ', ' || addr.AddressLine1 || ', ' || addr.City || ', ' || addr.State || ' ' || addr.PostalCode, '') as ShippingAddress,
                    agent.FirstName || ' ' || agent.LastName as DeliveryAgentName,
                    agent.PhoneNumber as DeliveryAgentPhone,
                    assigner.FirstName || ' ' || assigner.LastName as AssignedByName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(addr.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN addr.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                FROM DeliveryAssignments da
                INNER JOIN Orders o ON da.OrderId = o.Id
                INNER JOIN Users agent ON da.DeliveryAgentId = agent.Id
                INNER JOIN Users assigner ON da.AssignedBy = assigner.Id
                INNER JOIN Users customer ON o.CustomerId = customer.Id
                LEFT JOIN Addresses addr ON o.ShippingAddressId = addr.Id
                WHERE da.Id = @AssignmentId";

            var assignment = await connection.QueryFirstOrDefaultAsync<DeliveryAssignmentDto>(sql, new { AssignmentId = assignmentId });

            if (assignment != null)
            {
                assignment.OrderItems = (await GetOrderItemsAsync(connection, assignment.OrderId)).ToList();
            }

            return assignment;
        }

        public async Task<DeliveryAssignmentDto?> GetAssignmentByOrderIdAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                    da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                    da.Notes, da.CreatedAt, da.UpdatedAt,
                    o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate,
                    COALESCE(addr.FullName || ', ' || addr.AddressLine1 || ', ' || addr.City || ', ' || addr.State || ' ' || addr.PostalCode, '') as ShippingAddress,
                    agent.FirstName || ' ' || agent.LastName as DeliveryAgentName,
                    agent.PhoneNumber as DeliveryAgentPhone,
                    assigner.FirstName || ' ' || assigner.LastName as AssignedByName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(addr.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN addr.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                FROM DeliveryAssignments da
                INNER JOIN Orders o ON da.OrderId = o.Id
                INNER JOIN Users agent ON da.DeliveryAgentId = agent.Id
                INNER JOIN Users assigner ON da.AssignedBy = assigner.Id
                INNER JOIN Users customer ON o.CustomerId = customer.Id
                LEFT JOIN Addresses addr ON o.ShippingAddressId = addr.Id
                WHERE da.OrderId = @OrderId";

            return await connection.QueryFirstOrDefaultAsync<DeliveryAssignmentDto>(sql, new { OrderId = orderId });
        }

        public async Task<IEnumerable<DeliveryAssignmentDto>> GetAssignmentsByAgentIdAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                    da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                    da.Notes, da.CreatedAt, da.UpdatedAt,
                    o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate,
                    COALESCE(addr.FullName || ', ' || addr.AddressLine1 || ', ' || addr.City || ', ' || addr.State || ' ' || addr.PostalCode, '') as ShippingAddress,
                    agent.FirstName || ' ' || agent.LastName as DeliveryAgentName,
                    agent.PhoneNumber as DeliveryAgentPhone,
                    assigner.FirstName || ' ' || assigner.LastName as AssignedByName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(addr.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN addr.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                FROM DeliveryAssignments da
                INNER JOIN Orders o ON da.OrderId = o.Id
                INNER JOIN Users agent ON da.DeliveryAgentId = agent.Id
                INNER JOIN Users assigner ON da.AssignedBy = assigner.Id
                INNER JOIN Users customer ON o.CustomerId = customer.Id
                LEFT JOIN Addresses addr ON o.ShippingAddressId = addr.Id
                WHERE da.DeliveryAgentId = @AgentId
                ORDER BY
                    CASE da.Priority
                        WHEN 'Urgent' THEN 1
                        WHEN 'High' THEN 2
                        WHEN 'Normal' THEN 3
                        WHEN 'Low' THEN 4
                    END,
                    da.CreatedAt DESC";

            return await connection.QueryAsync<DeliveryAssignmentDto>(sql, new { AgentId = agentId });
        }

        public async Task<IEnumerable<DeliveryAssignmentDto>> GetAssignmentsByStatusAsync(string status)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                    da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                    da.Notes, da.CreatedAt, da.UpdatedAt,
                    o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate,
                    COALESCE(addr.FullName || ', ' || addr.AddressLine1 || ', ' || addr.City || ', ' || addr.State || ' ' || addr.PostalCode, '') as ShippingAddress,
                    agent.FirstName || ' ' || agent.LastName as DeliveryAgentName,
                    agent.PhoneNumber as DeliveryAgentPhone,
                    assigner.FirstName || ' ' || assigner.LastName as AssignedByName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(addr.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN addr.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                FROM DeliveryAssignments da
                INNER JOIN Orders o ON da.OrderId = o.Id
                INNER JOIN Users agent ON da.DeliveryAgentId = agent.Id
                INNER JOIN Users assigner ON da.AssignedBy = assigner.Id
                INNER JOIN Users customer ON o.CustomerId = customer.Id
                LEFT JOIN Addresses addr ON o.ShippingAddressId = addr.Id
                WHERE da.Status = @Status
                ORDER BY da.CreatedAt DESC";

            return await connection.QueryAsync<DeliveryAssignmentDto>(sql, new { Status = status });
        }

        public async Task<IEnumerable<DeliveryAssignmentDto>> GetAllAssignmentsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                    da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                    da.Notes, da.CreatedAt, da.UpdatedAt,
                    o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate,
                    COALESCE(addr.FullName || ', ' || addr.AddressLine1 || ', ' || addr.City || ', ' || addr.State || ' ' || addr.PostalCode, '') as ShippingAddress,
                    agent.FirstName || ' ' || agent.LastName as DeliveryAgentName,
                    agent.PhoneNumber as DeliveryAgentPhone,
                    assigner.FirstName || ' ' || assigner.LastName as AssignedByName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(addr.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN addr.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                    CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                FROM DeliveryAssignments da
                INNER JOIN Orders o ON da.OrderId = o.Id
                INNER JOIN Users agent ON da.DeliveryAgentId = agent.Id
                INNER JOIN Users assigner ON da.AssignedBy = assigner.Id
                INNER JOIN Users customer ON o.CustomerId = customer.Id
                LEFT JOIN Addresses addr ON o.ShippingAddressId = addr.Id
                ORDER BY da.CreatedAt DESC
                LIMIT 100";

            return await connection.QueryAsync<DeliveryAssignmentDto>(sql);
        }

        public async Task<Guid> CreateAssignmentAsync(CreateDeliveryAssignmentDto dto, Guid assignedBy)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var assignmentId = Guid.NewGuid();
                var now = DateTime.UtcNow;

                // Check if order already has an assignment
                var existingAssignment = await connection.QueryFirstOrDefaultAsync<Guid?>(
                    @"SELECT Id FROM DeliveryAssignments WHERE OrderId = @OrderId",
                    new { dto.OrderId },
                    transaction);

                if (existingAssignment.HasValue)
                {
                    throw new InvalidOperationException("This order already has a delivery assignment");
                }

                // Create assignment
                var sql = @"
                    INSERT INTO DeliveryAssignments
                    (Id, OrderId, DeliveryAgentId, AssignedBy, Status, Priority,
                     EstimatedDeliveryDate, Notes, CreatedAt, UpdatedAt)
                    VALUES
                    (@Id, @OrderId, @DeliveryAgentId, @AssignedBy, @Status, @Priority,
                     @EstimatedDeliveryDate, @Notes, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(sql, new
                {
                    Id = assignmentId,
                    dto.OrderId,
                    dto.DeliveryAgentId,
                    AssignedBy = assignedBy,
                    Status = DeliveryStatus.Assigned,
                    dto.Priority,
                    dto.EstimatedDeliveryDate,
                    dto.Notes,
                    CreatedAt = now,
                    UpdatedAt = now
                }, transaction);

                // Update order with delivery info
                var updateOrderSql = @"
                    UPDATE Orders
                    SET DeliveryAgentId = @DeliveryAgentId,
                        DeliveryStatus = @DeliveryStatus,
                        AssignedAt = @AssignedAt,
                        UpdatedAt = @UpdatedAt
                    WHERE Id = @OrderId";

                await connection.ExecuteAsync(updateOrderSql, new
                {
                    dto.DeliveryAgentId,
                    DeliveryStatus = DeliveryStatus.Assigned,
                    AssignedAt = now,
                    UpdatedAt = now,
                    dto.OrderId
                }, transaction);

                // Create initial status history
                await CreateStatusHistoryAsync(connection, transaction, assignmentId, dto.OrderId,
                    dto.DeliveryAgentId, null, DeliveryStatus.Assigned, "Order assigned for delivery", assignedBy);

                transaction.Commit();

                // Send notification to delivery agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = dto.DeliveryAgentId,
                    Title = "New Delivery Assigned",
                    Message = "You have been assigned a new delivery. Check your dashboard for details.",
                    Type = "DeliveryAssignment",
                    RelatedEntityType = "DeliveryAssignment",
                    RelatedEntityId = assignmentId
                });

                return assignmentId;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<bool> ReassignDeliveryAsync(Guid assignmentId, ReassignDeliveryDto dto, Guid reassignedBy)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                // Get current assignment
                var currentAssignment = await connection.QueryFirstOrDefaultAsync<DeliveryAssignment>(
                    @"SELECT * FROM DeliveryAssignments WHERE Id = @Id",
                    new { Id = assignmentId },
                    transaction);

                if (currentAssignment == null)
                    return false;

                var now = DateTime.UtcNow;
                var oldAgentId = currentAssignment.DeliveryAgentId;

                // Update assignment with new agent
                var sql = @"
                    UPDATE DeliveryAssignments
                    SET DeliveryAgentId = @NewAgentId, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id";

                await connection.ExecuteAsync(sql, new
                {
                    NewAgentId = dto.NewDeliveryAgentId,
                    UpdatedAt = now,
                    Id = assignmentId
                }, transaction);

                // Update order
                await connection.ExecuteAsync(@"
                    UPDATE Orders
                    SET DeliveryAgentId = @NewAgentId, AssignedAt = @AssignedAt, UpdatedAt = @UpdatedAt
                    WHERE Id = @OrderId",
                    new
                    {
                        NewAgentId = dto.NewDeliveryAgentId,
                        AssignedAt = now,
                        UpdatedAt = now,
                        currentAssignment.OrderId
                    }, transaction);

                // Create history entry
                await CreateStatusHistoryAsync(connection, transaction, assignmentId, currentAssignment.OrderId,
                    dto.NewDeliveryAgentId, currentAssignment.Status, currentAssignment.Status,
                    $"Delivery reassigned. Reason: {dto.Reason ?? "Not specified"}", reassignedBy);

                transaction.Commit();

                // Notify new agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = dto.NewDeliveryAgentId,
                    Title = "Delivery Reassigned to You",
                    Message = "A delivery has been reassigned to you. Check your dashboard for details.",
                    Type = "DeliveryAssignment",
                    RelatedEntityType = "DeliveryAssignment",
                    RelatedEntityId = assignmentId
                });

                // Notify old agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = oldAgentId,
                    Title = "Delivery Reassigned",
                    Message = "One of your deliveries has been reassigned to another agent.",
                    Type = "DeliveryAssignment",
                    RelatedEntityType = "DeliveryAssignment",
                    RelatedEntityId = assignmentId
                });

                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<bool> CancelAssignmentAsync(Guid assignmentId, Guid cancelledBy, string reason)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var assignment = await connection.QueryFirstOrDefaultAsync<DeliveryAssignment>(
                    @"SELECT * FROM DeliveryAssignments WHERE Id = @Id",
                    new { Id = assignmentId },
                    transaction);

                if (assignment == null)
                    return false;

                var now = DateTime.UtcNow;

                // Delete assignment
                await connection.ExecuteAsync(
                    @"DELETE FROM DeliveryAssignments WHERE Id = @Id",
                    new { Id = assignmentId },
                    transaction);

                // Update order to remove delivery info
                await connection.ExecuteAsync(@"
                    UPDATE Orders
                    SET DeliveryAgentId = NULL, DeliveryStatus = NULL, AssignedAt = NULL, UpdatedAt = @UpdatedAt
                    WHERE Id = @OrderId",
                    new { UpdatedAt = now, assignment.OrderId },
                    transaction);

                transaction.Commit();

                // Notify agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = assignment.DeliveryAgentId,
                    Title = "Delivery Cancelled",
                    Message = $"A delivery assignment has been cancelled. Reason: {reason}",
                    Type = "DeliveryAssignment",
                    RelatedEntityType = "Order",
                    RelatedEntityId = assignment.OrderId
                });

                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        // =====================================================
        // Status Operations
        // =====================================================

        public async Task<bool> UpdateDeliveryStatusAsync(Guid assignmentId, UpdateDeliveryStatusDto dto, Guid updatedBy)
        {
            if (!DeliveryStatus.IsValidStatus(dto.Status))
                throw new ArgumentException($"Invalid delivery status: {dto.Status}");

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var assignment = await connection.QueryFirstOrDefaultAsync<DeliveryAssignment>(
                    @"SELECT * FROM DeliveryAssignments WHERE Id = @Id",
                    new { Id = assignmentId },
                    transaction);

                if (assignment == null)
                    return false;

                var now = DateTime.UtcNow;
                var previousStatus = assignment.Status;

                // Update assignment status
                var updateSql = @"
                    UPDATE DeliveryAssignments
                    SET Status = @Status,
                        ActualDeliveryDate = CASE WHEN @Status = 'Delivered' THEN @Now ELSE ActualDeliveryDate END,
                        UpdatedAt = @Now
                    WHERE Id = @Id";

                await connection.ExecuteAsync(updateSql, new
                {
                    dto.Status,
                    Now = now,
                    Id = assignmentId
                }, transaction);

                // Get order details to check payment method
                var order = await connection.QueryFirstOrDefaultAsync<dynamic>(
                    @"SELECT PaymentMethod, PaymentStatus FROM Orders WHERE Id = @OrderId",
                    new { assignment.OrderId },
                    transaction);

                // Update order delivery status and handle COD payment
                string orderUpdateSql;
                object orderUpdateParams;

                if (dto.Status == DeliveryStatus.Delivered)
                {
                    // When delivered, update status and handle COD payment
                    var isCOD = order?.paymentmethod?.ToString()?.ToLower() == "cashondelivery" ||
                                order?.paymentmethod?.ToString()?.ToLower() == "cod";

                    orderUpdateSql = @"
                        UPDATE Orders
                        SET DeliveryStatus = @DeliveryStatus,
                            Status = 'Delivered',
                            ActualDeliveredAt = @Now,
                            PaymentStatus = CASE WHEN @IsCOD = true THEN 'Paid' ELSE PaymentStatus END,
                            UpdatedAt = @Now
                        WHERE Id = @OrderId";

                    orderUpdateParams = new
                    {
                        DeliveryStatus = dto.Status,
                        Now = now,
                        IsCOD = isCOD,
                        assignment.OrderId
                    };
                }
                else if (dto.Status == DeliveryStatus.Returned)
                {
                    // When returned, update order status
                    orderUpdateSql = @"
                        UPDATE Orders
                        SET DeliveryStatus = @DeliveryStatus,
                            Status = 'Returned',
                            UpdatedAt = @Now
                        WHERE Id = @OrderId";

                    orderUpdateParams = new
                    {
                        DeliveryStatus = dto.Status,
                        Now = now,
                        assignment.OrderId
                    };
                }
                else if (dto.Status == DeliveryStatus.FailedAttempt)
                {
                    // When failed, keep order status but update delivery status
                    orderUpdateSql = @"
                        UPDATE Orders
                        SET DeliveryStatus = @DeliveryStatus,
                            UpdatedAt = @Now
                        WHERE Id = @OrderId";

                    orderUpdateParams = new
                    {
                        DeliveryStatus = dto.Status,
                        Now = now,
                        assignment.OrderId
                    };
                }
                else
                {
                    // For other statuses (Accepted, PickedUp, InTransit, OutForDelivery)
                    // Map delivery status to order status if applicable
                    var orderStatus = dto.Status switch
                    {
                        DeliveryStatus.PickedUp => "Processing",
                        DeliveryStatus.InTransit => "Shipped",
                        DeliveryStatus.OutForDelivery => "Shipped",
                        _ => (string?)null
                    };

                    if (orderStatus != null)
                    {
                        orderUpdateSql = @"
                            UPDATE Orders
                            SET DeliveryStatus = @DeliveryStatus,
                                Status = @OrderStatus,
                                UpdatedAt = @Now
                            WHERE Id = @OrderId";

                        orderUpdateParams = new
                        {
                            DeliveryStatus = dto.Status,
                            OrderStatus = orderStatus,
                            Now = now,
                            assignment.OrderId
                        };
                    }
                    else
                    {
                        orderUpdateSql = @"
                            UPDATE Orders
                            SET DeliveryStatus = @DeliveryStatus,
                                UpdatedAt = @Now
                            WHERE Id = @OrderId";

                        orderUpdateParams = new
                        {
                            DeliveryStatus = dto.Status,
                            Now = now,
                            assignment.OrderId
                        };
                    }
                }

                await connection.ExecuteAsync(orderUpdateSql, orderUpdateParams, transaction);

                // Create status history
                await CreateStatusHistoryAsync(connection, transaction, assignmentId, assignment.OrderId,
                    assignment.DeliveryAgentId, previousStatus, dto.Status, dto.Notes, updatedBy,
                    dto.PhotoUrl, dto.Latitude, dto.Longitude, dto.RecipientName, dto.FailureReason);

                transaction.Commit();

                var orderEvent = dto.Status switch
                {
                    DeliveryStatus.InTransit => OrderEvents.Shipped,
                    DeliveryStatus.OutForDelivery => OrderEvents.OutForDelivery,
                    DeliveryStatus.Delivered => OrderEvents.Delivered,
                    _ => null
                };
                if (orderEvent != null) await _messaging.QueueOrderEventAsync(assignment.OrderId, orderEvent);

                // Add earning when delivery is completed
                if (dto.Status == DeliveryStatus.Delivered)
                {
                    var isCOD = order?.paymentmethod?.ToString()?.ToLower() == "cashondelivery" ||
                                order?.paymentmethod?.ToString()?.ToLower() == "cod";
                    try
                    {
                        await AddDeliveryEarningAsync(assignmentId, assignment.DeliveryAgentId, assignment.OrderId, isCOD);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Error adding delivery earning: {ex.Message}");
                        // Don't fail the status update if earning addition fails
                    }

                    // Send order delivered email (fire and forget)
                    _ = Task.Run(async () =>
                    {
                        try
                        {
                            // Get order and customer details
                            using var conn = _context.CreateConnection();
                            var orderDetails = await conn.QueryFirstOrDefaultAsync<dynamic>(@"
                                SELECT o.OrderNumber, o.TotalAmount,
                                       u.Email, u.FirstName, u.LastName,
                                       a.AddressLine1, a.City, a.State, a.PostalCode,
                                       o.Notes
                                FROM Orders o
                                LEFT JOIN Users u ON o.CustomerId = u.Id
                                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                                WHERE o.Id = @OrderId",
                                new { OrderId = assignment.OrderId });

                            if (orderDetails != null)
                            {
                                // Get email - either from user or from guest info in Notes
                                string? customerEmail = orderDetails.email;
                                string customerName = $"{orderDetails.firstname} {orderDetails.lastname}".Trim();

                                // Check if guest order (email stored in Notes)
                                if ((string.IsNullOrEmpty(customerEmail) || customerEmail == "guest@system.internal") && !string.IsNullOrEmpty((string?)orderDetails.notes))
                                {
                                    var notes = (string)orderDetails.notes;
                                    if (notes.StartsWith("[GUEST:"))
                                    {
                                        var guestInfo = notes.Substring(7, notes.IndexOf(']') - 7);
                                        var parts = guestInfo.Split('|');
                                        customerEmail = parts[0];
                                    }
                                }

                                if (!string.IsNullOrEmpty(customerEmail))
                                {
                                    var shippingAddr = $"{orderDetails.addressline1}, {orderDetails.city}, {orderDetails.state} {orderDetails.postalcode}";

                                    string orderNum = orderDetails.ordernumber;
                                    await _emailService.SendOrderDeliveredEmailAsync(new OrderEmailDto
                                    {
                                        CustomerEmail = customerEmail,
                                        CustomerName = string.IsNullOrEmpty(customerName) ? "Valued Customer" : customerName,
                                        OrderId = orderNum,
                                        DeliveryDate = now,
                                        ShippingAddress = shippingAddr
                                    });
                                    _logger.LogInformation("Order delivered email sent for order {OrderNumber}", orderNum);
                                }
                            }
                        }
                        catch (Exception emailEx)
                        {
                            _logger.LogError(emailEx, "Failed to send order delivered email for order {OrderId}", assignment.OrderId);
                        }
                    });
                }

                // Get order details for notification
                var orderNumber = await connection.QueryFirstOrDefaultAsync<string>(
                    @"SELECT OrderNumber FROM Orders WHERE Id = @OrderId",
                    new { assignment.OrderId });

                // Notify admin of status change
                var admins = await connection.QueryAsync<Guid>(
                    @"SELECT Id FROM Users WHERE Role = 'Admin' AND IsActive = true");

                foreach (var adminId in admins)
                {
                    await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                    {
                        UserId = adminId,
                        Title = $"Delivery Status: {dto.Status}",
                        Message = $"Order {orderNumber} delivery status updated to {dto.Status}",
                        Type = "DeliveryStatusUpdate",
                        RelatedEntityType = "Order",
                        RelatedEntityId = assignment.OrderId
                    });
                }

                return true;
            }
            catch (Exception ex)
            {
                transaction.Rollback();
                Console.WriteLine($"Error updating delivery status: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task<IEnumerable<DeliveryStatusHistoryDto>> GetStatusHistoryAsync(Guid assignmentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    h.Id, h.DeliveryAssignmentId, h.OrderId, h.PreviousStatus, h.NewStatus,
                    h.Notes, h.PhotoUrl, h.Latitude, h.Longitude, h.RecipientName,
                    h.FailureReason, h.CreatedAt, h.CreatedBy,
                    u.FirstName || ' ' || u.LastName as CreatedByName
                FROM DeliveryStatusHistory h
                INNER JOIN Users u ON h.CreatedBy = u.Id
                WHERE h.DeliveryAssignmentId = @AssignmentId
                ORDER BY h.CreatedAt DESC";

            var history = await connection.QueryAsync<DeliveryStatusHistoryDto>(sql, new { AssignmentId = assignmentId });

            foreach (var item in history)
            {
                item.TimeAgo = GetTimeAgo(item.CreatedAt);
            }

            return history;
        }

        public async Task<IEnumerable<DeliveryStatusHistoryDto>> GetStatusHistoryByOrderAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    h.Id, h.DeliveryAssignmentId, h.OrderId, h.PreviousStatus, h.NewStatus,
                    h.Notes, h.PhotoUrl, h.Latitude, h.Longitude, h.RecipientName,
                    h.FailureReason, h.CreatedAt, h.CreatedBy,
                    u.FirstName || ' ' || u.LastName as CreatedByName
                FROM DeliveryStatusHistory h
                INNER JOIN Users u ON h.CreatedBy = u.Id
                WHERE h.OrderId = @OrderId
                ORDER BY h.CreatedAt DESC";

            var history = await connection.QueryAsync<DeliveryStatusHistoryDto>(sql, new { OrderId = orderId });

            foreach (var item in history)
            {
                item.TimeAgo = GetTimeAgo(item.CreatedAt);
            }

            return history;
        }

        // =====================================================
        // Delivery Agent Operations
        // =====================================================

        public async Task<DeliveryAgentDashboardDto> GetAgentDashboardAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            var today = DateTime.UtcNow.Date;

            // Initialize result with zeros
            var result = new DeliveryAgentDashboardDto
            {
                TotalAssigned = 0,
                PendingPickup = 0,
                InTransit = 0,
                OutForDelivery = 0,
                DeliveredToday = 0,
                FailedToday = 0,
                ActiveDeliveries = new List<DeliveryAssignmentDto>(),
                CompletedToday = new List<DeliveryAssignmentDto>()
            };

            try
            {
                // Get all assignments for this agent
                var allAssignments = await connection.QueryAsync<DeliveryAssignmentDto>(@"
                    SELECT
                        da.Id, da.OrderId, da.DeliveryAgentId, da.AssignedBy,
                        da.Status, da.Priority, da.EstimatedDeliveryDate, da.ActualDeliveryDate,
                        da.Notes, da.CreatedAt, da.UpdatedAt,
                        o.OrderNumber, o.TotalAmount as OrderAmount, o.PaymentStatus,
                        o.PaymentMethod, o.OrderDate,
                        COALESCE(a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode, '') as ShippingAddress,
                        CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE customer.FirstName || ' ' || customer.LastName END as CustomerName,
                        CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN a.PhoneNumber ELSE customer.PhoneNumber END as CustomerPhone,
                        CASE WHEN customer.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE customer.Email END as CustomerEmail
                    FROM DeliveryAssignments da
                    INNER JOIN Orders o ON da.OrderId = o.Id
                    INNER JOIN Users customer ON o.CustomerId = customer.Id
                    LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                    WHERE da.DeliveryAgentId = @AgentId
                    ORDER BY da.CreatedAt DESC",
                    new { AgentId = agentId });

                var assignmentsList = allAssignments.ToList();

                // Calculate counts from the list
                result.TotalAssigned = assignmentsList.Count(a => DeliveryStatus.IsActiveStatus(a.Status));
                result.PendingPickup = assignmentsList.Count(a => a.Status == "Assigned" || a.Status == "Accepted");
                result.InTransit = assignmentsList.Count(a => a.Status == "InTransit");
                result.OutForDelivery = assignmentsList.Count(a => a.Status == "OutForDelivery");
                result.DeliveredToday = assignmentsList.Count(a => a.Status == "Delivered" && a.ActualDeliveryDate?.Date == today);
                result.FailedToday = assignmentsList.Count(a => a.Status == "FailedAttempt" && a.UpdatedAt.Date == today);

                // Get active and completed deliveries
                result.ActiveDeliveries = assignmentsList.Where(a => DeliveryStatus.IsActiveStatus(a.Status)).ToList();
                result.CompletedToday = assignmentsList.Where(a => DeliveryStatus.IsCompletedStatus(a.Status) && a.ActualDeliveryDate?.Date == today).ToList();

                // Get earnings summary
                var weekStart = today.AddDays(-(int)today.DayOfWeek);
                var monthStart = new DateTime(today.Year, today.Month, 1);

                var userEarnings = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                    SELECT COALESCE(TotalEarnings, 0) as TotalEarnings,
                           COALESCE(PendingEarnings, 0) as PendingEarnings
                    FROM Users WHERE Id = @AgentId",
                    new { AgentId = agentId });

                var periodEarnings = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                    SELECT
                        COALESCE(SUM(CASE WHEN DATE(CreatedAt) = @Today THEN TotalEarning ELSE 0 END), 0) as TodayEarnings,
                        COALESCE(SUM(CASE WHEN CreatedAt >= @WeekStart THEN TotalEarning ELSE 0 END), 0) as WeekEarnings,
                        COALESCE(SUM(CASE WHEN CreatedAt >= @MonthStart THEN TotalEarning ELSE 0 END), 0) as MonthEarnings
                    FROM DeliveryEarnings
                    WHERE DeliveryAgentId = @AgentId",
                    new { AgentId = agentId, Today = today, WeekStart = weekStart, MonthStart = monthStart });

                result.TotalEarnings = userEarnings?.totalearnings != null ? Convert.ToDecimal(userEarnings.totalearnings) : 0;
                result.PendingEarnings = userEarnings?.pendingearnings != null ? Convert.ToDecimal(userEarnings.pendingearnings) : 0;
                result.TodayEarnings = periodEarnings?.todayearnings != null ? Convert.ToDecimal(periodEarnings.todayearnings) : 0;
                result.WeekEarnings = periodEarnings?.weekearnings != null ? Convert.ToDecimal(periodEarnings.weekearnings) : 0;
                result.MonthEarnings = periodEarnings?.monthearnings != null ? Convert.ToDecimal(periodEarnings.monthearnings) : 0;
            }
            catch (Exception ex)
            {
                // Log the full exception for debugging
                Console.WriteLine($"Error loading agent dashboard for {agentId}: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                // Re-throw so the controller can handle it
                throw;
            }

            return result;
        }

        public async Task<IEnumerable<DeliveryAgentDto>> GetAllDeliveryAgentsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber,
                    u.IsActive, u.CreatedAt,
                    COALESCE(SUM(CASE WHEN da.Status IN ('Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery') THEN 1 ELSE 0 END), 0) as ActiveDeliveries,
                    COALESCE(SUM(CASE WHEN da.Status = 'Delivered' AND DATE(da.ActualDeliveryDate) = CURRENT_DATE THEN 1 ELSE 0 END), 0) as CompletedToday,
                    COUNT(da.Id) as TotalDeliveries
                FROM Users u
                LEFT JOIN DeliveryAssignments da ON u.Id = da.DeliveryAgentId
                WHERE u.Role = 'DeliveryAgent'
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.CreatedAt
                ORDER BY u.FirstName, u.LastName";

            return await connection.QueryAsync<DeliveryAgentDto>(sql);
        }

        public async Task<IEnumerable<DeliveryAgentDto>> GetAvailableAgentsAsync()
        {
            using var connection = _context.CreateConnection();

            // Get agents with less than 10 active deliveries
            var sql = @"
                SELECT
                    u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber,
                    u.IsActive, u.CreatedAt,
                    COALESCE(SUM(CASE WHEN da.Status IN ('Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery') THEN 1 ELSE 0 END), 0) as ActiveDeliveries,
                    COALESCE(SUM(CASE WHEN da.Status = 'Delivered' AND DATE(da.ActualDeliveryDate) = CURRENT_DATE THEN 1 ELSE 0 END), 0) as CompletedToday,
                    COUNT(da.Id) as TotalDeliveries
                FROM Users u
                LEFT JOIN DeliveryAssignments da ON u.Id = da.DeliveryAgentId
                WHERE u.Role = 'DeliveryAgent' AND u.IsActive = true
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.CreatedAt
                HAVING COALESCE(SUM(CASE WHEN da.Status IN ('Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery') THEN 1 ELSE 0 END), 0) < 10
                ORDER BY COALESCE(SUM(CASE WHEN da.Status IN ('Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery') THEN 1 ELSE 0 END), 0)";

            return await connection.QueryAsync<DeliveryAgentDto>(sql);
        }

        public async Task<DeliveryAgentDto?> GetDeliveryAgentByIdAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber,
                    u.IsActive, u.CreatedAt,
                    COALESCE(SUM(CASE WHEN da.Status IN ('Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery') THEN 1 ELSE 0 END), 0) as ActiveDeliveries,
                    COALESCE(SUM(CASE WHEN da.Status = 'Delivered' AND DATE(da.ActualDeliveryDate) = CURRENT_DATE THEN 1 ELSE 0 END), 0) as CompletedToday,
                    COUNT(da.Id) as TotalDeliveries
                FROM Users u
                LEFT JOIN DeliveryAssignments da ON u.Id = da.DeliveryAgentId
                WHERE u.Id = @AgentId AND u.Role = 'DeliveryAgent'
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.CreatedAt";

            return await connection.QueryFirstOrDefaultAsync<DeliveryAgentDto>(sql, new { AgentId = agentId });
        }

        public async Task<Guid> CreateDeliveryAgentAsync(CreateDeliveryAgentDto dto)
        {
            using var connection = _context.CreateConnection();

            var agentId = Guid.NewGuid();
            var now = DateTime.UtcNow;
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);

            var sql = @"
                INSERT INTO Users
                (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive, CreatedAt, UpdatedAt)
                VALUES
                (@Id, @Email, @PasswordHash, @FirstName, @LastName, @PhoneNumber, @Role, @IsActive, @CreatedAt, @UpdatedAt)";

            await connection.ExecuteAsync(sql, new
            {
                Id = agentId,
                dto.Email,
                PasswordHash = passwordHash,
                dto.FirstName,
                dto.LastName,
                dto.PhoneNumber,
                Role = "DeliveryAgent",
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            });

            return agentId;
        }

        public async Task<bool> UpdateDeliveryAgentAsync(Guid agentId, UpdateDeliveryAgentDto dto)
        {
            using var connection = _context.CreateConnection();

            var updates = new List<string>();
            var parameters = new DynamicParameters();
            parameters.Add("Id", agentId);
            parameters.Add("UpdatedAt", DateTime.UtcNow);

            if (dto.FirstName != null)
            {
                updates.Add("FirstName = @FirstName");
                parameters.Add("FirstName", dto.FirstName);
            }
            if (dto.LastName != null)
            {
                updates.Add("LastName = @LastName");
                parameters.Add("LastName", dto.LastName);
            }
            if (dto.PhoneNumber != null)
            {
                updates.Add("PhoneNumber = @PhoneNumber");
                parameters.Add("PhoneNumber", dto.PhoneNumber);
            }
            if (dto.IsActive.HasValue)
            {
                updates.Add("IsActive = @IsActive");
                parameters.Add("IsActive", dto.IsActive.Value);
            }

            if (!updates.Any())
                return true;

            updates.Add("UpdatedAt = @UpdatedAt");

            var sql = $"UPDATE Users SET {string.Join(", ", updates)} WHERE Id = @Id AND Role = 'DeliveryAgent'";
            var rowsAffected = await connection.ExecuteAsync(sql, parameters);

            return rowsAffected > 0;
        }

        public async Task<bool> DeactivateDeliveryAgentAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Users
                SET IsActive = false, UpdatedAt = @UpdatedAt
                WHERE Id = @Id AND Role = 'DeliveryAgent'";

            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = agentId, UpdatedAt = DateTime.UtcNow });
            return rowsAffected > 0;
        }

        // =====================================================
        // Admin Operations
        // =====================================================

        public async Task<DeliveryOverviewDto> GetDeliveryOverviewAsync()
        {
            using var connection = _context.CreateConnection();

            var today = DateTime.UtcNow.Date;

            // Get delivery stats using CASE WHEN instead of FILTER (more compatible)
            var statsSql = @"
                SELECT
                    COALESCE(SUM(CASE WHEN Status IN ('Assigned', 'Accepted') THEN 1 ELSE 0 END), 0) as totalassigned,
                    COALESCE(SUM(CASE WHEN Status IN ('PickedUp', 'InTransit') THEN 1 ELSE 0 END), 0) as totalintransit,
                    COALESCE(SUM(CASE WHEN Status = 'OutForDelivery' THEN 1 ELSE 0 END), 0) as totaloutfordelivery,
                    COALESCE(SUM(CASE WHEN Status = 'Delivered' AND DATE(ActualDeliveryDate) = @Today THEN 1 ELSE 0 END), 0) as totaldeliveredtoday,
                    COALESCE(SUM(CASE WHEN Status = 'FailedAttempt' AND DATE(UpdatedAt) = @Today THEN 1 ELSE 0 END), 0) as totalfailedtoday
                FROM DeliveryAssignments";

            var stats = await connection.QueryFirstOrDefaultAsync<dynamic>(statsSql, new { Today = today });

            // Get pending assignment count (orders ready for assignment)
            // Uses NOT EXISTS to check DeliveryAssignments instead of relying on DeliveryAgentId column
            var pendingCountSql = @"
                SELECT COUNT(*)
                FROM Orders o
                WHERE o.Status IN ('Confirmed', 'Processing')
                AND NOT EXISTS (SELECT 1 FROM DeliveryAssignments da WHERE da.OrderId = o.Id)";

            var pendingCount = await connection.QueryFirstOrDefaultAsync<long?>(pendingCountSql) ?? 0;

            // Get active agents count
            var activeAgentsCount = await connection.QueryFirstOrDefaultAsync<long?>(
                @"SELECT COUNT(*) FROM Users WHERE Role = 'DeliveryAgent' AND IsActive = true") ?? 0;

            // Get available agents
            var availableAgents = new List<DeliveryAgentDto>();
            try
            {
                availableAgents = (await GetAvailableAgentsAsync()).ToList();
            }
            catch { /* Ignore if fails */ }

            // Get recent assignments
            var recentAssignments = new List<DeliveryAssignmentDto>();
            try
            {
                recentAssignments = (await GetAllAssignmentsAsync()).Take(10).ToList();
            }
            catch { /* Ignore if fails */ }

            return new DeliveryOverviewDto
            {
                TotalPendingAssignment = (int)pendingCount,
                TotalAssigned = stats?.totalassigned != null ? Convert.ToInt32(stats.totalassigned) : 0,
                TotalInTransit = stats?.totalintransit != null ? Convert.ToInt32(stats.totalintransit) : 0,
                TotalOutForDelivery = stats?.totaloutfordelivery != null ? Convert.ToInt32(stats.totaloutfordelivery) : 0,
                TotalDeliveredToday = stats?.totaldeliveredtoday != null ? Convert.ToInt32(stats.totaldeliveredtoday) : 0,
                TotalFailedToday = stats?.totalfailedtoday != null ? Convert.ToInt32(stats.totalfailedtoday) : 0,
                TotalActiveAgents = (int)activeAgentsCount,
                AvailableAgents = availableAgents,
                RecentAssignments = recentAssignments
            };
        }

        public async Task<IEnumerable<OrderReadyForAssignmentDto>> GetOrdersReadyForAssignmentAsync()
        {
            using var connection = _context.CreateConnection();

            // Get orders that are ready for delivery but not yet assigned
            // Uses NOT EXISTS to check DeliveryAssignments instead of relying on DeliveryAgentId column
            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.TotalAmount, o.PaymentStatus,
                    o.PaymentMethod, o.OrderDate, o.Status as OrderStatus,
                    COALESCE(a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode, '') as ShippingAddress,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as CustomerName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN a.PhoneNumber ELSE u.PhoneNumber END as CustomerPhone,
                    (SELECT COUNT(*) FROM OrderItems oi WHERE oi.OrderId = o.Id) as ItemCount
                FROM Orders o
                INNER JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                WHERE o.Status IN ('Confirmed', 'Processing')
                AND NOT EXISTS (SELECT 1 FROM DeliveryAssignments da WHERE da.OrderId = o.Id)
                ORDER BY o.OrderDate ASC";

            return await connection.QueryAsync<OrderReadyForAssignmentDto>(sql);
        }

        public async Task<ProofOfDeliveryDto?> GetProofOfDeliveryAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    h.OrderId,
                    o.OrderNumber,
                    h.PhotoUrl,
                    h.RecipientName,
                    h.RecipientSignature,
                    h.Notes,
                    h.CreatedAt as DeliveredAt,
                    u.FirstName || ' ' || u.LastName as DeliveredByName,
                    h.Latitude,
                    h.Longitude
                FROM DeliveryStatusHistory h
                INNER JOIN Orders o ON h.OrderId = o.Id
                INNER JOIN Users u ON h.CreatedBy = u.Id
                WHERE h.OrderId = @OrderId AND h.NewStatus = 'Delivered'
                ORDER BY h.CreatedAt DESC
                LIMIT 1";

            return await connection.QueryFirstOrDefaultAsync<ProofOfDeliveryDto>(sql, new { OrderId = orderId });
        }

        // =====================================================
        // Helper Methods
        // =====================================================

        private async Task CreateStatusHistoryAsync(
            System.Data.IDbConnection connection,
            System.Data.IDbTransaction transaction,
            Guid assignmentId,
            Guid orderId,
            Guid agentId,
            string? previousStatus,
            string newStatus,
            string? notes,
            Guid createdBy,
            string? photoUrl = null,
            decimal? latitude = null,
            decimal? longitude = null,
            string? recipientName = null,
            string? failureReason = null)
        {
            var sql = @"
                INSERT INTO DeliveryStatusHistory
                (Id, DeliveryAssignmentId, OrderId, DeliveryAgentId, PreviousStatus, NewStatus,
                 Notes, PhotoUrl, Latitude, Longitude, RecipientName, FailureReason, CreatedAt, CreatedBy)
                VALUES
                (@Id, @DeliveryAssignmentId, @OrderId, @DeliveryAgentId, @PreviousStatus, @NewStatus,
                 @Notes, @PhotoUrl, @Latitude, @Longitude, @RecipientName, @FailureReason, @CreatedAt, @CreatedBy)";

            await connection.ExecuteAsync(sql, new
            {
                Id = Guid.NewGuid(),
                DeliveryAssignmentId = assignmentId,
                OrderId = orderId,
                DeliveryAgentId = agentId,
                PreviousStatus = previousStatus,
                NewStatus = newStatus,
                Notes = notes,
                PhotoUrl = photoUrl,
                Latitude = latitude,
                Longitude = longitude,
                RecipientName = recipientName,
                FailureReason = failureReason,
                CreatedAt = DateTime.UtcNow,
                CreatedBy = createdBy
            }, transaction);
        }

        private async Task<IEnumerable<OrderItemDto>> GetOrderItemsAsync(System.Data.IDbConnection connection, Guid orderId)
        {
            var sql = @"
                SELECT
                    oi.Id, oi.OrderId, oi.ProductId, oi.ProductName, oi.SKU as ProductSKU,
                    oi.Quantity, oi.UnitPrice, oi.TotalPrice,
                    oi.ProductVariantId,
                    p.Name as ProductName,
                    (SELECT ImageUrl FROM ProductImages pi WHERE pi.ProductId = oi.ProductId AND pi.IsPrimary = true LIMIT 1) as ProductImage
                FROM OrderItems oi
                LEFT JOIN Products p ON oi.ProductId = p.Id
                WHERE oi.OrderId = @OrderId";

            return await connection.QueryAsync<OrderItemDto>(sql, new { OrderId = orderId });
        }

        private string GetTimeAgo(DateTime dateTime)
        {
            var timeSpan = DateTime.UtcNow - dateTime;

            if (timeSpan.TotalSeconds < 60)
                return "just now";
            if (timeSpan.TotalMinutes < 60)
                return $"{(int)timeSpan.TotalMinutes}m ago";
            if (timeSpan.TotalHours < 24)
                return $"{(int)timeSpan.TotalHours}h ago";
            if (timeSpan.TotalDays < 7)
                return $"{(int)timeSpan.TotalDays}d ago";
            if (timeSpan.TotalDays < 30)
                return $"{(int)(timeSpan.TotalDays / 7)}w ago";
            if (timeSpan.TotalDays < 365)
                return $"{(int)(timeSpan.TotalDays / 30)}mo ago";

            return $"{(int)(timeSpan.TotalDays / 365)}y ago";
        }

        // =====================================================
        // Earnings Operations
        // =====================================================

        public async Task<DeliveryEarningSettingDto?> GetEarningSettingsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, EarningPerDelivery, EarningPerKm, BonusForCOD,
                       MinimumEarning, MaximumEarning, IsActive, UpdatedAt
                FROM DeliveryEarningSettings
                WHERE IsActive = true
                LIMIT 1";

            return await connection.QueryFirstOrDefaultAsync<DeliveryEarningSettingDto>(sql);
        }

        public async Task<bool> UpdateEarningSettingsAsync(UpdateEarningSettingDto dto, Guid updatedBy)
        {
            using var connection = _context.CreateConnection();

            // Check if settings exist
            var existingId = await connection.QueryFirstOrDefaultAsync<Guid?>(
                "SELECT Id FROM DeliveryEarningSettings WHERE IsActive = true LIMIT 1");

            var now = DateTime.UtcNow;

            if (existingId.HasValue)
            {
                // Update existing settings
                var sql = @"
                    UPDATE DeliveryEarningSettings
                    SET EarningPerDelivery = @EarningPerDelivery,
                        EarningPerKm = @EarningPerKm,
                        BonusForCOD = @BonusForCOD,
                        MinimumEarning = @MinimumEarning,
                        MaximumEarning = @MaximumEarning,
                        UpdatedAt = @UpdatedAt,
                        UpdatedBy = @UpdatedBy
                    WHERE Id = @Id";

                await connection.ExecuteAsync(sql, new
                {
                    dto.EarningPerDelivery,
                    dto.EarningPerKm,
                    dto.BonusForCOD,
                    dto.MinimumEarning,
                    dto.MaximumEarning,
                    UpdatedAt = now,
                    UpdatedBy = updatedBy,
                    Id = existingId.Value
                });
            }
            else
            {
                // Create new settings
                var sql = @"
                    INSERT INTO DeliveryEarningSettings
                    (Id, EarningPerDelivery, EarningPerKm, BonusForCOD, MinimumEarning, MaximumEarning, IsActive, CreatedAt, UpdatedAt, UpdatedBy)
                    VALUES
                    (@Id, @EarningPerDelivery, @EarningPerKm, @BonusForCOD, @MinimumEarning, @MaximumEarning, true, @Now, @Now, @UpdatedBy)";

                await connection.ExecuteAsync(sql, new
                {
                    Id = Guid.NewGuid(),
                    dto.EarningPerDelivery,
                    dto.EarningPerKm,
                    dto.BonusForCOD,
                    dto.MinimumEarning,
                    dto.MaximumEarning,
                    Now = now,
                    UpdatedBy = updatedBy
                });
            }

            return true;
        }

        public async Task<AgentEarningsSummaryDto> GetAgentEarningsSummaryAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            var today = DateTime.UtcNow.Date;
            var weekStart = today.AddDays(-(int)today.DayOfWeek);
            var monthStart = new DateTime(today.Year, today.Month, 1);

            // Get user's total earnings from Users table
            var userEarnings = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT COALESCE(TotalEarnings, 0) as TotalEarnings,
                       COALESCE(PendingEarnings, 0) as PendingEarnings,
                       COALESCE(PaidEarnings, 0) as PaidEarnings
                FROM Users WHERE Id = @AgentId",
                new { AgentId = agentId });

            // Get earnings for different periods
            var periodEarnings = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT
                    COALESCE(SUM(CASE WHEN DATE(CreatedAt) = @Today THEN TotalEarning ELSE 0 END), 0) as TodayEarnings,
                    COALESCE(SUM(CASE WHEN CreatedAt >= @WeekStart THEN TotalEarning ELSE 0 END), 0) as WeekEarnings,
                    COALESCE(SUM(CASE WHEN CreatedAt >= @MonthStart THEN TotalEarning ELSE 0 END), 0) as MonthEarnings,
                    COUNT(CASE WHEN CreatedAt >= @MonthStart THEN 1 END) as TotalDeliveriesThisMonth
                FROM DeliveryEarnings
                WHERE DeliveryAgentId = @AgentId",
                new { AgentId = agentId, Today = today, WeekStart = weekStart, MonthStart = monthStart });

            // Get recent earnings
            var recentEarnings = await connection.QueryAsync<DeliveryEarningDto>(@"
                SELECT
                    e.Id, e.DeliveryAgentId, e.DeliveryAssignmentId, e.OrderId,
                    e.BaseEarning, e.BonusEarning, e.TotalEarning, e.EarningType,
                    e.Notes, e.IsPaid, e.PaidAt, e.CreatedAt,
                    o.OrderNumber,
                    c.FirstName || ' ' || c.LastName as CustomerName
                FROM DeliveryEarnings e
                INNER JOIN Orders o ON e.OrderId = o.Id
                INNER JOIN Users c ON o.CustomerId = c.Id
                WHERE e.DeliveryAgentId = @AgentId
                ORDER BY e.CreatedAt DESC
                LIMIT 10",
                new { AgentId = agentId });

            return new AgentEarningsSummaryDto
            {
                TotalEarnings = userEarnings?.totalearnings != null ? Convert.ToDecimal(userEarnings.totalearnings) : 0,
                PendingEarnings = userEarnings?.pendingearnings != null ? Convert.ToDecimal(userEarnings.pendingearnings) : 0,
                PaidEarnings = userEarnings?.paidearnings != null ? Convert.ToDecimal(userEarnings.paidearnings) : 0,
                TodayEarnings = periodEarnings?.todayearnings != null ? Convert.ToDecimal(periodEarnings.todayearnings) : 0,
                WeekEarnings = periodEarnings?.weekearnings != null ? Convert.ToDecimal(periodEarnings.weekearnings) : 0,
                MonthEarnings = periodEarnings?.monthearnings != null ? Convert.ToDecimal(periodEarnings.monthearnings) : 0,
                TotalDeliveriesThisMonth = periodEarnings?.totaldeliveriesthismonth != null ? Convert.ToInt32(periodEarnings.totaldeliveriesthismonth) : 0,
                RecentEarnings = recentEarnings.ToList()
            };
        }

        public async Task<IEnumerable<DeliveryEarningDto>> GetAgentEarningsHistoryAsync(Guid agentId, DateTime? fromDate = null, DateTime? toDate = null)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    e.Id, e.DeliveryAgentId, e.DeliveryAssignmentId, e.OrderId,
                    e.BaseEarning, e.BonusEarning, e.TotalEarning, e.EarningType,
                    e.Notes, e.IsPaid, e.PaidAt, e.CreatedAt,
                    o.OrderNumber,
                    c.FirstName || ' ' || c.LastName as CustomerName,
                    a.FirstName || ' ' || a.LastName as DeliveryAgentName
                FROM DeliveryEarnings e
                INNER JOIN Orders o ON e.OrderId = o.Id
                INNER JOIN Users c ON o.CustomerId = c.Id
                INNER JOIN Users a ON e.DeliveryAgentId = a.Id
                WHERE e.DeliveryAgentId = @AgentId
                AND (@FromDate IS NULL OR e.CreatedAt >= @FromDate)
                AND (@ToDate IS NULL OR e.CreatedAt <= @ToDate)
                ORDER BY e.CreatedAt DESC";

            return await connection.QueryAsync<DeliveryEarningDto>(sql, new
            {
                AgentId = agentId,
                FromDate = fromDate,
                ToDate = toDate?.AddDays(1)
            });
        }

        public async Task<IEnumerable<AgentEarningsOverviewDto>> GetAllAgentsEarningsAsync()
        {
            using var connection = _context.CreateConnection();

            var monthStart = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1);

            var sql = @"
                SELECT
                    u.Id as AgentId,
                    u.FirstName || ' ' || u.LastName as AgentName,
                    u.Email,
                    u.PhoneNumber,
                    COALESCE(u.TotalEarnings, 0) as TotalEarnings,
                    COALESCE(u.PendingEarnings, 0) as PendingEarnings,
                    COALESCE(u.PaidEarnings, 0) as PaidEarnings,
                    COUNT(DISTINCT da.Id) as TotalDeliveries,
                    COUNT(DISTINCT CASE WHEN da.ActualDeliveryDate >= @MonthStart THEN da.Id END) as DeliveriesThisMonth,
                    u.PaymentMethod,
                    u.UPIId,
                    u.BankAccountNumber,
                    u.BankIFSC,
                    u.BankName,
                    u.BankAccountHolderName,
                    u.WalletProvider,
                    u.WalletNumber
                FROM Users u
                LEFT JOIN DeliveryAssignments da ON u.Id = da.DeliveryAgentId AND da.Status = 'Delivered'
                WHERE u.Role = 'DeliveryAgent'
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber,
                         u.TotalEarnings, u.PendingEarnings, u.PaidEarnings,
                         u.PaymentMethod, u.UPIId, u.BankAccountNumber, u.BankIFSC,
                         u.BankName, u.BankAccountHolderName, u.WalletProvider, u.WalletNumber
                ORDER BY u.FirstName, u.LastName";

            return await connection.QueryAsync<AgentEarningsOverviewDto>(sql, new { MonthStart = monthStart });
        }

        public async Task<bool> MarkEarningsAsPaidAsync(MarkEarningsPaidDto dto, Guid paidBy)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var now = DateTime.UtcNow;
                decimal totalPaid = 0;

                if (dto.EarningIds != null && dto.EarningIds.Any())
                {
                    // Mark specific earnings as paid
                    var sql = @"
                        UPDATE DeliveryEarnings
                        SET IsPaid = true, PaidAt = @Now, ClaimStatus = 'Paid'
                        WHERE Id = ANY(@EarningIds) AND DeliveryAgentId = @AgentId AND IsPaid = false
                        RETURNING TotalEarning";

                    var amounts = await connection.QueryAsync<decimal>(sql, new
                    {
                        Now = now,
                        EarningIds = dto.EarningIds.ToArray(),
                        dto.AgentId
                    }, transaction);

                    totalPaid = amounts.Sum();
                }
                else if (dto.Amount.HasValue)
                {
                    // Mark earnings up to specified amount as paid (partial payment)
                    totalPaid = dto.Amount.Value;

                    // Mark all pending as paid and track amount
                    var sql = @"
                        UPDATE DeliveryEarnings
                        SET IsPaid = true, PaidAt = @Now, ClaimStatus = 'Paid'
                        WHERE DeliveryAgentId = @AgentId AND IsPaid = false";

                    await connection.ExecuteAsync(sql, new { Now = now, dto.AgentId }, transaction);
                }
                else
                {
                    // Pay All - mark all pending earnings as paid
                    var sql = @"
                        UPDATE DeliveryEarnings
                        SET IsPaid = true, PaidAt = @Now, ClaimStatus = 'Paid'
                        WHERE DeliveryAgentId = @AgentId AND IsPaid = false
                        RETURNING TotalEarning";

                    var amounts = await connection.QueryAsync<decimal>(sql, new
                    {
                        Now = now,
                        dto.AgentId
                    }, transaction);

                    totalPaid = amounts.Sum();
                }

                // Update user's earnings
                if (totalPaid > 0)
                {
                    await connection.ExecuteAsync(@"
                        UPDATE Users
                        SET PendingEarnings = PendingEarnings - @Amount,
                            PaidEarnings = PaidEarnings + @Amount,
                            UpdatedAt = @Now
                        WHERE Id = @AgentId",
                        new { Amount = totalPaid, Now = now, dto.AgentId }, transaction);

                    // Also update any associated claims to 'Paid' status
                    // Get distinct ClaimIds from the paid earnings
                    var affectedClaimIds = await connection.QueryAsync<Guid>(@"
                        SELECT DISTINCT ClaimId FROM DeliveryEarnings
                        WHERE DeliveryAgentId = @AgentId AND IsPaid = true AND ClaimId IS NOT NULL",
                        new { dto.AgentId }, transaction);

                    foreach (var claimId in affectedClaimIds)
                    {
                        // Check if all earnings for this claim are now paid
                        var unpaidCount = await connection.QueryFirstOrDefaultAsync<int>(@"
                            SELECT COUNT(*) FROM DeliveryEarnings
                            WHERE ClaimId = @ClaimId AND IsPaid = false",
                            new { ClaimId = claimId }, transaction);

                        if (unpaidCount == 0)
                        {
                            // Get current claim status
                            var currentStatus = await connection.QueryFirstOrDefaultAsync<string>(@"
                                SELECT Status FROM EarningClaims WHERE Id = @ClaimId",
                                new { ClaimId = claimId }, transaction);

                            if (currentStatus != null && currentStatus != "Paid" && currentStatus != "Cancelled")
                            {
                                // Update claim to Paid
                                await connection.ExecuteAsync(@"
                                    UPDATE EarningClaims
                                    SET Status = 'Paid',
                                        ProcessedAt = @Now,
                                        ProcessedBy = @ProcessedBy,
                                        PaymentNotes = COALESCE(PaymentNotes, '') || ' (Paid via direct payment)',
                                        UpdatedAt = @Now
                                    WHERE Id = @ClaimId",
                                    new { Now = now, ProcessedBy = paidBy, ClaimId = claimId }, transaction);

                                // Create status history
                                await connection.ExecuteAsync(@"
                                    INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                                    VALUES (@Id, @ClaimId, @PreviousStatus, 'Paid', 'Paid via direct payment from earnings settings', @ChangedBy, @Now)",
                                    new
                                    {
                                        Id = Guid.NewGuid(),
                                        ClaimId = claimId,
                                        PreviousStatus = currentStatus,
                                        ChangedBy = paidBy,
                                        Now = now
                                    }, transaction);
                            }
                        }
                    }
                }

                transaction.Commit();

                // Notify agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = dto.AgentId,
                    Title = "Payment Received",
                    Message = $"Your earnings of Rs. {totalPaid:F2} have been processed.",
                    Type = "EarningPayment"
                });

                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<Guid?> AddDeliveryEarningAsync(Guid assignmentId, Guid agentId, Guid orderId, bool isCOD)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                // Check if earning already exists for this assignment
                var existingEarning = await connection.QueryFirstOrDefaultAsync<Guid?>(
                    "SELECT Id FROM DeliveryEarnings WHERE DeliveryAssignmentId = @AssignmentId",
                    new { AssignmentId = assignmentId }, transaction);

                if (existingEarning.HasValue)
                    return existingEarning; // Already added

                // Get earning settings
                var settings = await connection.QueryFirstOrDefaultAsync<DeliveryEarningSetting>(@"
                    SELECT * FROM DeliveryEarningSettings WHERE IsActive = true LIMIT 1",
                    transaction: transaction);

                if (settings == null)
                {
                    // Use defaults if no settings
                    settings = new DeliveryEarningSetting
                    {
                        EarningPerDelivery = 50,
                        BonusForCOD = 10,
                        MinimumEarning = 30,
                        MaximumEarning = 200
                    };
                }

                var baseEarning = settings.EarningPerDelivery;
                var bonusEarning = isCOD ? settings.BonusForCOD : 0;
                var totalEarning = Math.Min(Math.Max(baseEarning + bonusEarning, settings.MinimumEarning), settings.MaximumEarning);

                var earningId = Guid.NewGuid();
                var now = DateTime.UtcNow;

                // Create earning record
                await connection.ExecuteAsync(@"
                    INSERT INTO DeliveryEarnings
                    (Id, DeliveryAgentId, DeliveryAssignmentId, OrderId, BaseEarning, BonusEarning, TotalEarning, EarningType, Notes, IsPaid, CreatedAt)
                    VALUES
                    (@Id, @AgentId, @AssignmentId, @OrderId, @BaseEarning, @BonusEarning, @TotalEarning, @EarningType, @Notes, false, @CreatedAt)",
                    new
                    {
                        Id = earningId,
                        AgentId = agentId,
                        AssignmentId = assignmentId,
                        OrderId = orderId,
                        BaseEarning = baseEarning,
                        BonusEarning = bonusEarning,
                        TotalEarning = totalEarning,
                        EarningType = "Delivery",
                        Notes = isCOD ? "Delivery + COD bonus" : "Delivery",
                        CreatedAt = now
                    }, transaction);

                // Update user's total and pending earnings
                await connection.ExecuteAsync(@"
                    UPDATE Users
                    SET TotalEarnings = COALESCE(TotalEarnings, 0) + @Amount,
                        PendingEarnings = COALESCE(PendingEarnings, 0) + @Amount,
                        UpdatedAt = @Now
                    WHERE Id = @AgentId",
                    new { Amount = totalEarning, Now = now, AgentId = agentId }, transaction);

                transaction.Commit();

                return earningId;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        // =====================================================
        // Earning Claims Operations
        // =====================================================

        public async Task<ClaimsOverviewDto> GetClaimsOverviewAsync()
        {
            using var connection = _context.CreateConnection();

            var monthStart = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1);

            var stats = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT
                    COUNT(CASE WHEN Status = 'Pending' THEN 1 END) as TotalPending,
                    COUNT(CASE WHEN Status = 'Approved' THEN 1 END) as TotalApproved,
                    COUNT(CASE WHEN Status = 'Processing' THEN 1 END) as TotalProcessing,
                    COUNT(CASE WHEN Status = 'Paid' AND ProcessedAt >= @MonthStart THEN 1 END) as TotalPaidThisMonth,
                    COALESCE(SUM(CASE WHEN Status = 'Pending' THEN ClaimAmount ELSE 0 END), 0) as TotalPendingAmount,
                    COALESCE(SUM(CASE WHEN Status = 'Approved' THEN ClaimAmount ELSE 0 END), 0) as TotalApprovedAmount,
                    COALESCE(SUM(CASE WHEN Status = 'Paid' AND ProcessedAt >= @MonthStart THEN ClaimAmount ELSE 0 END), 0) as TotalPaidThisMonthAmount
                FROM EarningClaims",
                new { MonthStart = monthStart });

            var recentClaims = await connection.QueryAsync<EarningClaimDto>(@"
                SELECT
                    c.Id as ""Id"",
                    c.ClaimNumber as ""ClaimNumber"",
                    c.DeliveryAgentId as ""DeliveryAgentId"",
                    c.ClaimAmount as ""ClaimAmount"",
                    c.Status as ""Status"",
                    c.RequestedAt as ""RequestedAt"",
                    c.AgentNotes as ""AgentNotes"",
                    c.ApprovedAt as ""ApprovedAt"",
                    c.ApprovalNotes as ""ApprovalNotes"",
                    c.RejectionReason as ""RejectionReason"",
                    c.ProcessedAt as ""ProcessedAt"",
                    c.PaymentMethod as ""PaymentMethod"",
                    c.TransactionId as ""TransactionId"",
                    c.PaymentNotes as ""PaymentNotes"",
                    c.CreatedAt as ""CreatedAt"",
                    u.FirstName || ' ' || u.LastName as ""AgentName"",
                    u.Email as ""AgentEmail"",
                    u.PhoneNumber as ""AgentPhone"",
                    u.PaymentMethod as ""AgentPaymentMethod"",
                    u.UPIId as ""AgentUPIId"",
                    u.BankAccountNumber as ""AgentBankAccount"",
                    u.BankName as ""AgentBankName"",
                    u.BankIFSC as ""AgentBankIFSC"",
                    approver.FirstName || ' ' || approver.LastName as ""ApprovedByName"",
                    processor.FirstName || ' ' || processor.LastName as ""ProcessedByName""
                FROM EarningClaims c
                INNER JOIN Users u ON c.DeliveryAgentId = u.Id
                LEFT JOIN Users approver ON c.ApprovedBy = approver.Id
                LEFT JOIN Users processor ON c.ProcessedBy = processor.Id
                ORDER BY c.CreatedAt DESC
                LIMIT 20");

            return new ClaimsOverviewDto
            {
                TotalPending = stats?.totalpending != null ? Convert.ToInt32(stats.totalpending) : 0,
                TotalApproved = stats?.totalapproved != null ? Convert.ToInt32(stats.totalapproved) : 0,
                TotalProcessing = stats?.totalprocessing != null ? Convert.ToInt32(stats.totalprocessing) : 0,
                TotalPaidThisMonth = stats?.totalpaidthismonth != null ? Convert.ToInt32(stats.totalpaidthismonth) : 0,
                TotalPendingAmount = stats?.totalpendingamount != null ? Convert.ToDecimal(stats.totalpendingamount) : 0,
                TotalApprovedAmount = stats?.totalapprovedamount != null ? Convert.ToDecimal(stats.totalapprovedamount) : 0,
                TotalPaidThisMonthAmount = stats?.totalpaidthismonthamount != null ? Convert.ToDecimal(stats.totalpaidthismonthamount) : 0,
                RecentClaims = recentClaims.ToList()
            };
        }

        public async Task<IEnumerable<EarningClaimDto>> GetAllClaimsAsync(string? status = null)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.Id as ""Id"",
                    c.ClaimNumber as ""ClaimNumber"",
                    c.DeliveryAgentId as ""DeliveryAgentId"",
                    c.ClaimAmount as ""ClaimAmount"",
                    c.Status as ""Status"",
                    c.RequestedAt as ""RequestedAt"",
                    c.AgentNotes as ""AgentNotes"",
                    c.ApprovedAt as ""ApprovedAt"",
                    c.ApprovalNotes as ""ApprovalNotes"",
                    c.RejectionReason as ""RejectionReason"",
                    c.ProcessedAt as ""ProcessedAt"",
                    c.PaymentMethod as ""PaymentMethod"",
                    c.TransactionId as ""TransactionId"",
                    c.PaymentNotes as ""PaymentNotes"",
                    c.CreatedAt as ""CreatedAt"",
                    u.FirstName || ' ' || u.LastName as ""AgentName"",
                    u.Email as ""AgentEmail"",
                    u.PhoneNumber as ""AgentPhone"",
                    u.PaymentMethod as ""AgentPaymentMethod"",
                    u.UPIId as ""AgentUPIId"",
                    u.BankAccountNumber as ""AgentBankAccount"",
                    u.BankName as ""AgentBankName"",
                    u.BankIFSC as ""AgentBankIFSC"",
                    approver.FirstName || ' ' || approver.LastName as ""ApprovedByName"",
                    processor.FirstName || ' ' || processor.LastName as ""ProcessedByName""
                FROM EarningClaims c
                INNER JOIN Users u ON c.DeliveryAgentId = u.Id
                LEFT JOIN Users approver ON c.ApprovedBy = approver.Id
                LEFT JOIN Users processor ON c.ProcessedBy = processor.Id
                WHERE (@Status IS NULL OR c.Status = @Status)
                ORDER BY c.CreatedAt DESC";

            return await connection.QueryAsync<EarningClaimDto>(sql, new { Status = status });
        }

        public async Task<EarningClaimDto?> GetClaimByIdAsync(Guid claimId)
        {
            using var connection = _context.CreateConnection();

            var claim = await connection.QueryFirstOrDefaultAsync<EarningClaimDto>(@"
                SELECT
                    c.Id as ""Id"",
                    c.ClaimNumber as ""ClaimNumber"",
                    c.DeliveryAgentId as ""DeliveryAgentId"",
                    c.ClaimAmount as ""ClaimAmount"",
                    c.Status as ""Status"",
                    c.RequestedAt as ""RequestedAt"",
                    c.AgentNotes as ""AgentNotes"",
                    c.ApprovedAt as ""ApprovedAt"",
                    c.ApprovalNotes as ""ApprovalNotes"",
                    c.RejectionReason as ""RejectionReason"",
                    c.ProcessedAt as ""ProcessedAt"",
                    c.PaymentMethod as ""PaymentMethod"",
                    c.TransactionId as ""TransactionId"",
                    c.PaymentNotes as ""PaymentNotes"",
                    c.CreatedAt as ""CreatedAt"",
                    u.FirstName || ' ' || u.LastName as ""AgentName"",
                    u.Email as ""AgentEmail"",
                    u.PhoneNumber as ""AgentPhone"",
                    u.PaymentMethod as ""AgentPaymentMethod"",
                    u.UPIId as ""AgentUPIId"",
                    u.BankAccountNumber as ""AgentBankAccount"",
                    u.BankName as ""AgentBankName"",
                    u.BankIFSC as ""AgentBankIFSC"",
                    approver.FirstName || ' ' || approver.LastName as ""ApprovedByName"",
                    processor.FirstName || ' ' || processor.LastName as ""ProcessedByName""
                FROM EarningClaims c
                INNER JOIN Users u ON c.DeliveryAgentId = u.Id
                LEFT JOIN Users approver ON c.ApprovedBy = approver.Id
                LEFT JOIN Users processor ON c.ProcessedBy = processor.Id
                WHERE c.Id = @ClaimId",
                new { ClaimId = claimId });

            if (claim != null)
            {
                // Get associated earnings
                claim.Earnings = (await connection.QueryAsync<DeliveryEarningDto>(@"
                    SELECT
                        e.Id, e.DeliveryAgentId, e.DeliveryAssignmentId, e.OrderId,
                        e.BaseEarning, e.BonusEarning, e.TotalEarning, e.EarningType,
                        e.Notes, e.IsPaid, e.PaidAt, e.CreatedAt,
                        o.OrderNumber,
                        c.FirstName || ' ' || c.LastName as CustomerName
                    FROM DeliveryEarnings e
                    INNER JOIN Orders o ON e.OrderId = o.Id
                    INNER JOIN Users c ON o.CustomerId = c.Id
                    WHERE e.ClaimId = @ClaimId
                    ORDER BY e.CreatedAt DESC",
                    new { ClaimId = claimId })).ToList();
            }

            return claim;
        }

        public async Task<IEnumerable<EarningClaimDto>> GetClaimsByAgentAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            return await connection.QueryAsync<EarningClaimDto>(@"
                SELECT
                    c.Id as ""Id"",
                    c.ClaimNumber as ""ClaimNumber"",
                    c.DeliveryAgentId as ""DeliveryAgentId"",
                    c.ClaimAmount as ""ClaimAmount"",
                    c.Status as ""Status"",
                    c.RequestedAt as ""RequestedAt"",
                    c.AgentNotes as ""AgentNotes"",
                    c.ApprovedAt as ""ApprovedAt"",
                    c.ApprovalNotes as ""ApprovalNotes"",
                    c.RejectionReason as ""RejectionReason"",
                    c.ProcessedAt as ""ProcessedAt"",
                    c.PaymentMethod as ""PaymentMethod"",
                    c.TransactionId as ""TransactionId"",
                    c.PaymentNotes as ""PaymentNotes"",
                    c.CreatedAt as ""CreatedAt"",
                    u.FirstName || ' ' || u.LastName as ""AgentName"",
                    u.Email as ""AgentEmail"",
                    u.PhoneNumber as ""AgentPhone"",
                    approver.FirstName || ' ' || approver.LastName as ""ApprovedByName"",
                    processor.FirstName || ' ' || processor.LastName as ""ProcessedByName"",
                    u.PaymentMethod as ""AgentPaymentMethod"",
                    u.UPIId as ""AgentUPIId"",
                    u.BankAccountNumber as ""AgentBankAccount"",
                    u.BankName as ""AgentBankName"",
                    u.BankIFSC as ""AgentBankIFSC""
                FROM EarningClaims c
                INNER JOIN Users u ON c.DeliveryAgentId = u.Id
                LEFT JOIN Users approver ON c.ApprovedBy = approver.Id
                LEFT JOIN Users processor ON c.ProcessedBy = processor.Id
                WHERE c.DeliveryAgentId = @AgentId
                ORDER BY c.CreatedAt DESC",
                new { AgentId = agentId });
        }

        public async Task<IEnumerable<DeliveryEarningDto>> GetUnclaimedEarningsAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            return await connection.QueryAsync<DeliveryEarningDto>(@"
                SELECT
                    e.Id, e.DeliveryAgentId, e.DeliveryAssignmentId, e.OrderId,
                    e.BaseEarning, e.BonusEarning, e.TotalEarning, e.EarningType,
                    e.Notes, e.IsPaid, e.PaidAt, e.CreatedAt,
                    o.OrderNumber,
                    c.FirstName || ' ' || c.LastName as CustomerName
                FROM DeliveryEarnings e
                INNER JOIN Orders o ON e.OrderId = o.Id
                INNER JOIN Users c ON o.CustomerId = c.Id
                WHERE e.DeliveryAgentId = @AgentId
                AND e.ClaimId IS NULL
                AND e.IsPaid = false
                ORDER BY e.CreatedAt DESC",
                new { AgentId = agentId });
        }

        public async Task<Guid> CreateClaimAsync(Guid agentId, CreateEarningClaimDto dto)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                // Generate claim number
                var claimNumber = await connection.QueryFirstOrDefaultAsync<long>(
                    "SELECT nextval('claim_number_seq')", transaction: transaction);
                var claimNumberStr = $"CLM{claimNumber:D6}";

                // Get earnings to include in claim
                IEnumerable<dynamic> earningsToCliam;
                decimal claimAmount;

                if (dto.EarningIds != null && dto.EarningIds.Any())
                {
                    // Specific earnings selected
                    earningsToCliam = await connection.QueryAsync<dynamic>(@"
                        SELECT Id, TotalEarning FROM DeliveryEarnings
                        WHERE Id = ANY(@EarningIds)
                        AND DeliveryAgentId = @AgentId
                        AND ClaimId IS NULL
                        AND IsPaid = false",
                        new { EarningIds = dto.EarningIds.ToArray(), AgentId = agentId }, transaction);

                    claimAmount = earningsToCliam.Sum(e => (decimal)e.totalearning);
                }
                else if (dto.Amount.HasValue)
                {
                    // Claim up to specified amount
                    earningsToCliam = await connection.QueryAsync<dynamic>(@"
                        SELECT Id, TotalEarning FROM DeliveryEarnings
                        WHERE DeliveryAgentId = @AgentId
                        AND ClaimId IS NULL
                        AND IsPaid = false
                        ORDER BY CreatedAt ASC",
                        new { AgentId = agentId }, transaction);

                    claimAmount = Math.Min(dto.Amount.Value, earningsToCliam.Sum(e => (decimal)e.totalearning));
                }
                else
                {
                    // Claim all unclaimed earnings
                    earningsToCliam = await connection.QueryAsync<dynamic>(@"
                        SELECT Id, TotalEarning FROM DeliveryEarnings
                        WHERE DeliveryAgentId = @AgentId
                        AND ClaimId IS NULL
                        AND IsPaid = false
                        ORDER BY CreatedAt ASC",
                        new { AgentId = agentId }, transaction);

                    claimAmount = earningsToCliam.Sum(e => (decimal)e.totalearning);
                }

                if (claimAmount <= 0)
                    throw new InvalidOperationException("No unclaimed earnings available");

                var claimId = Guid.NewGuid();
                var now = DateTime.UtcNow;

                // Create the claim
                await connection.ExecuteAsync(@"
                    INSERT INTO EarningClaims
                    (Id, ClaimNumber, DeliveryAgentId, ClaimAmount, Status, RequestedAt, AgentNotes, CreatedAt, UpdatedAt)
                    VALUES
                    (@Id, @ClaimNumber, @AgentId, @ClaimAmount, 'Pending', @Now, @Notes, @Now, @Now)",
                    new
                    {
                        Id = claimId,
                        ClaimNumber = claimNumberStr,
                        AgentId = agentId,
                        ClaimAmount = claimAmount,
                        Now = now,
                        dto.Notes
                    }, transaction);

                // Link earnings to claim
                var earningIds = earningsToCliam.Select(e => (Guid)e.id).ToList();
                decimal runningTotal = 0;
                var earningsToLink = new List<Guid>();

                foreach (var earning in earningsToCliam)
                {
                    if (runningTotal + (decimal)earning.totalearning <= claimAmount)
                    {
                        earningsToLink.Add((Guid)earning.id);
                        runningTotal += (decimal)earning.totalearning;
                    }
                    if (runningTotal >= claimAmount) break;
                }

                // Update earnings with claim ID
                if (earningsToLink.Any())
                {
                    await connection.ExecuteAsync(@"
                        UPDATE DeliveryEarnings
                        SET ClaimId = @ClaimId, ClaimStatus = 'Claimed'
                        WHERE Id = ANY(@EarningIds)",
                        new { ClaimId = claimId, EarningIds = earningsToLink.ToArray() }, transaction);

                    // Insert into ClaimEarnings junction table
                    foreach (var earningId in earningsToLink)
                    {
                        var amount = earningsToCliam.First(e => (Guid)e.id == earningId).totalearning;
                        await connection.ExecuteAsync(@"
                            INSERT INTO ClaimEarnings (Id, ClaimId, EarningId, Amount)
                            VALUES (@Id, @ClaimId, @EarningId, @Amount)",
                            new { Id = Guid.NewGuid(), ClaimId = claimId, EarningId = earningId, Amount = amount }, transaction);
                    }
                }

                // Create status history
                await connection.ExecuteAsync(@"
                    INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                    VALUES (@Id, @ClaimId, NULL, 'Pending', 'Claim created', @ChangedBy, @Now)",
                    new { Id = Guid.NewGuid(), ClaimId = claimId, ChangedBy = agentId, Now = now }, transaction);

                transaction.Commit();

                // Notify admins
                var admins = await connection.QueryAsync<Guid>(
                    @"SELECT Id FROM Users WHERE Role IN ('Admin', 'SuperAdmin') AND IsActive = true");
                foreach (var adminId in admins)
                {
                    await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                    {
                        UserId = adminId,
                        Title = "New Earning Claim",
                        Message = $"A new earning claim of Rs. {claimAmount:F2} ({claimNumberStr}) requires approval.",
                        Type = "EarningClaim"
                    });
                }

                return claimId;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<bool> ProcessClaimAsync(Guid claimId, ProcessClaimDto dto, Guid processedBy)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var claim = await connection.QueryFirstOrDefaultAsync<dynamic>(
                    "SELECT Status, DeliveryAgentId, ClaimNumber, ClaimAmount FROM EarningClaims WHERE Id = @ClaimId",
                    new { ClaimId = claimId }, transaction);

                if (claim == null)
                    throw new KeyNotFoundException("Claim not found");

                var currentStatus = (string)claim.status;
                string newStatus;

                if (dto.Action == "Approve")
                {
                    if (!DomainModels.ClaimStatus.CanApprove(currentStatus))
                        throw new InvalidOperationException($"Cannot approve claim with status {currentStatus}");
                    newStatus = DomainModels.ClaimStatus.Approved;
                }
                else if (dto.Action == "Reject")
                {
                    if (!DomainModels.ClaimStatus.CanReject(currentStatus))
                        throw new InvalidOperationException($"Cannot reject claim with status {currentStatus}");
                    newStatus = DomainModels.ClaimStatus.Rejected;
                }
                else
                {
                    throw new ArgumentException("Invalid action. Must be 'Approve' or 'Reject'");
                }

                var now = DateTime.UtcNow;

                // Update claim
                await connection.ExecuteAsync(@"
                    UPDATE EarningClaims
                    SET Status = @NewStatus,
                        ApprovedAt = @Now,
                        ApprovedBy = @ApprovedBy,
                        ApprovalNotes = @Notes,
                        RejectionReason = @RejectionReason,
                        UpdatedAt = @Now
                    WHERE Id = @ClaimId",
                    new
                    {
                        NewStatus = newStatus,
                        Now = now,
                        ApprovedBy = processedBy,
                        dto.Notes,
                        dto.RejectionReason,
                        ClaimId = claimId
                    }, transaction);

                // If rejected, release the earnings back
                if (newStatus == DomainModels.ClaimStatus.Rejected)
                {
                    await connection.ExecuteAsync(@"
                        UPDATE DeliveryEarnings
                        SET ClaimId = NULL, ClaimStatus = 'Unclaimed'
                        WHERE ClaimId = @ClaimId",
                        new { ClaimId = claimId }, transaction);
                }

                // Create status history
                await connection.ExecuteAsync(@"
                    INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                    VALUES (@Id, @ClaimId, @PreviousStatus, @NewStatus, @Notes, @ChangedBy, @Now)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        ClaimId = claimId,
                        PreviousStatus = currentStatus,
                        NewStatus = newStatus,
                        Notes = newStatus == DomainModels.ClaimStatus.Rejected ? dto.RejectionReason : dto.Notes,
                        ChangedBy = processedBy,
                        Now = now
                    }, transaction);

                transaction.Commit();

                // Notify agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = (Guid)claim.deliveryagentid,
                    Title = newStatus == DomainModels.ClaimStatus.Approved ? "Claim Approved" : "Claim Rejected",
                    Message = newStatus == DomainModels.ClaimStatus.Approved
                        ? $"Your earning claim {claim.claimnumber} of Rs. {claim.claimamount:F2} has been approved and is pending payment."
                        : $"Your earning claim {claim.claimnumber} has been rejected. Reason: {dto.RejectionReason ?? "Not specified"}",
                    Type = "EarningClaim"
                });

                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<bool> StartProcessingClaimAsync(Guid claimId, Guid processedBy)
        {
            using var connection = _context.CreateConnection();

            var claim = await connection.QueryFirstOrDefaultAsync<dynamic>(
                "SELECT Status, DeliveryAgentId, ClaimNumber FROM EarningClaims WHERE Id = @ClaimId",
                new { ClaimId = claimId });

            if (claim == null)
                throw new KeyNotFoundException("Claim not found");

            if (!DomainModels.ClaimStatus.CanProcess((string)claim.status))
                throw new InvalidOperationException($"Cannot process claim with status {claim.status}");

            var now = DateTime.UtcNow;

            await connection.ExecuteAsync(@"
                UPDATE EarningClaims
                SET Status = 'Processing', UpdatedAt = @Now
                WHERE Id = @ClaimId",
                new { Now = now, ClaimId = claimId });

            // Create status history
            await connection.ExecuteAsync(@"
                INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                VALUES (@Id, @ClaimId, @PreviousStatus, 'Processing', 'Payment processing started', @ChangedBy, @Now)",
                new
                {
                    Id = Guid.NewGuid(),
                    ClaimId = claimId,
                    PreviousStatus = claim.status,
                    ChangedBy = processedBy,
                    Now = now
                });

            // Notify agent
            await _notificationService.CreateNotificationAsync(new NotificationCreateDto
            {
                UserId = (Guid)claim.deliveryagentid,
                Title = "Payment Processing",
                Message = $"Your earning claim {claim.claimnumber} is being processed for payment.",
                Type = "EarningClaim"
            });

            return true;
        }

        public async Task<bool> CompletePaymentAsync(Guid claimId, ProcessPaymentDto dto, Guid paidBy)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var claim = await connection.QueryFirstOrDefaultAsync<dynamic>(
                    "SELECT Status, DeliveryAgentId, ClaimNumber, ClaimAmount FROM EarningClaims WHERE Id = @ClaimId",
                    new { ClaimId = claimId }, transaction);

                if (claim == null)
                    throw new KeyNotFoundException("Claim not found");

                if (!DomainModels.ClaimStatus.CanMarkPaid((string)claim.status))
                    throw new InvalidOperationException($"Cannot mark payment complete for claim with status {claim.status}");

                var now = DateTime.UtcNow;

                // Update claim
                await connection.ExecuteAsync(@"
                    UPDATE EarningClaims
                    SET Status = 'Paid',
                        ProcessedAt = @Now,
                        ProcessedBy = @ProcessedBy,
                        PaymentMethod = @PaymentMethod,
                        TransactionId = @TransactionId,
                        PaymentNotes = @Notes,
                        UpdatedAt = @Now
                    WHERE Id = @ClaimId",
                    new
                    {
                        Now = now,
                        ProcessedBy = paidBy,
                        dto.PaymentMethod,
                        dto.TransactionId,
                        dto.Notes,
                        ClaimId = claimId
                    }, transaction);

                // Mark associated earnings as paid
                await connection.ExecuteAsync(@"
                    UPDATE DeliveryEarnings
                    SET IsPaid = true, PaidAt = @Now, ClaimStatus = 'Paid'
                    WHERE ClaimId = @ClaimId",
                    new { Now = now, ClaimId = claimId }, transaction);

                // Update user's earnings
                await connection.ExecuteAsync(@"
                    UPDATE Users
                    SET PendingEarnings = GREATEST(0, COALESCE(PendingEarnings, 0) - @Amount),
                        PaidEarnings = COALESCE(PaidEarnings, 0) + @Amount,
                        UpdatedAt = @Now
                    WHERE Id = @AgentId",
                    new { Amount = (decimal)claim.claimamount, Now = now, AgentId = (Guid)claim.deliveryagentid }, transaction);

                // Create status history
                await connection.ExecuteAsync(@"
                    INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                    VALUES (@Id, @ClaimId, 'Processing', 'Paid', @Notes, @ChangedBy, @Now)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        ClaimId = claimId,
                        Notes = $"Payment completed via {dto.PaymentMethod}. Transaction ID: {dto.TransactionId ?? "N/A"}",
                        ChangedBy = paidBy,
                        Now = now
                    }, transaction);

                transaction.Commit();

                // Notify agent
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = (Guid)claim.deliveryagentid,
                    Title = "Payment Received",
                    Message = $"Your earning claim {claim.claimnumber} of Rs. {claim.claimamount:F2} has been paid via {dto.PaymentMethod}.",
                    Type = "EarningPayment"
                });

                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<IEnumerable<ClaimStatusHistoryDto>> GetClaimHistoryAsync(Guid claimId)
        {
            using var connection = _context.CreateConnection();

            return await connection.QueryAsync<ClaimStatusHistoryDto>(@"
                SELECT
                    h.Id, h.ClaimId, h.PreviousStatus, h.NewStatus, h.Notes, h.ChangedBy, h.ChangedAt,
                    u.FirstName || ' ' || u.LastName as ChangedByName
                FROM ClaimStatusHistory h
                INNER JOIN Users u ON h.ChangedBy = u.Id
                WHERE h.ClaimId = @ClaimId
                ORDER BY h.ChangedAt DESC",
                new { ClaimId = claimId });
        }

        public async Task<bool> CancelClaimAsync(Guid claimId, Guid agentId)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var claim = await connection.QueryFirstOrDefaultAsync<dynamic>(
                    "SELECT Status, DeliveryAgentId FROM EarningClaims WHERE Id = @ClaimId",
                    new { ClaimId = claimId }, transaction);

                if (claim == null)
                    throw new KeyNotFoundException("Claim not found");

                if ((Guid)claim.deliveryagentid != agentId)
                    throw new UnauthorizedAccessException("You can only cancel your own claims");

                if (!DomainModels.ClaimStatus.CanCancel((string)claim.status))
                    throw new InvalidOperationException($"Cannot cancel claim with status {claim.status}");

                var now = DateTime.UtcNow;

                // Update claim
                await connection.ExecuteAsync(@"
                    UPDATE EarningClaims
                    SET Status = 'Cancelled', UpdatedAt = @Now
                    WHERE Id = @ClaimId",
                    new { Now = now, ClaimId = claimId }, transaction);

                // Release earnings
                await connection.ExecuteAsync(@"
                    UPDATE DeliveryEarnings
                    SET ClaimId = NULL, ClaimStatus = 'Unclaimed'
                    WHERE ClaimId = @ClaimId",
                    new { ClaimId = claimId }, transaction);

                // Create status history
                await connection.ExecuteAsync(@"
                    INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
                    VALUES (@Id, @ClaimId, @PreviousStatus, 'Cancelled', 'Claim cancelled by agent', @ChangedBy, @Now)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        ClaimId = claimId,
                        PreviousStatus = claim.status,
                        ChangedBy = agentId,
                        Now = now
                    }, transaction);

                transaction.Commit();
                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        // =====================================================
        // Agent Payment Details Operations
        // =====================================================

        public async Task<AgentPaymentDetailsDto?> GetAgentPaymentDetailsAsync(Guid agentId)
        {
            using var connection = _context.CreateConnection();

            return await connection.QueryFirstOrDefaultAsync<AgentPaymentDetailsDto>(@"
                SELECT
                    Id as AgentId,
                    PaymentMethod,
                    UPIId,
                    BankAccountNumber,
                    BankIFSC,
                    BankName,
                    BankAccountHolderName,
                    WalletProvider,
                    WalletNumber
                FROM Users
                WHERE Id = @AgentId",
                new { AgentId = agentId });
        }

        public async Task<bool> UpdateAgentPaymentDetailsAsync(Guid agentId, UpdateAgentPaymentDetailsDto dto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Users
                SET PaymentMethod = @PaymentMethod,
                    UPIId = @UPIId,
                    BankAccountNumber = @BankAccountNumber,
                    BankIFSC = @BankIFSC,
                    BankName = @BankName,
                    BankAccountHolderName = @BankAccountHolderName,
                    WalletProvider = @WalletProvider,
                    WalletNumber = @WalletNumber,
                    UpdatedAt = @Now
                WHERE Id = @AgentId";

            var rows = await connection.ExecuteAsync(sql, new
            {
                dto.PaymentMethod,
                dto.UPIId,
                dto.BankAccountNumber,
                dto.BankIFSC,
                dto.BankName,
                dto.BankAccountHolderName,
                dto.WalletProvider,
                dto.WalletNumber,
                Now = DateTime.UtcNow,
                AgentId = agentId
            });

            return rows > 0;
        }
    }
}
