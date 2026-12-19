using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Middleware;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class OrdersController : ApiControllerBase
    {
        private readonly IOrder _orderService;
        private readonly ILogger<OrdersController> _logger;

        public OrdersController(IOrder orderService, ILogger<OrdersController> logger)
        {
            _orderService = orderService;
            _logger = logger;
        }

        [HttpGet]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetAllOrders()
        {
            try
            {
                var orders = await _orderService.GetAllOrdersAsync();

                // Map to frontend-expected format
                var mappedOrders = orders.Select(o => new
                {
                    id = o.Id,
                    orderNumber = o.OrderNumber,
                    userId = o.UserId,
                    customerName = o.UserName,
                    customerEmail = o.UserEmail,
                    isGuest = o.IsGuest,
                    source = o.Source,
                    status = o.OrderStatus,
                    subtotal = o.TotalAmount,
                    taxAmount = o.TaxAmount,
                    shippingAmount = o.ShippingAmount,
                    discountAmount = o.DiscountAmount,
                    totalAmount = o.FinalAmount,
                    paymentMethod = o.PaymentMethod,
                    paymentStatus = o.PaymentStatus,
                    shippingAddress = BuildShippingAddress(o),
                    billingAddress = !string.IsNullOrEmpty(o.BillingAddress) ? ParseAddress(o.BillingAddress) : null,
                    notes = o.CustomerNotes,
                    items = o.OrderItems?.Select(i => new
                    {
                        id = i.Id,
                        productId = i.ProductId,
                        productName = i.ProductName,
                        productSku = i.ProductSku,
                        productImage = i.ProductImage,
                        quantity = i.Quantity,
                        unitPrice = i.UnitPrice,
                        totalPrice = i.TotalPrice,
                        size = i.Size,
                        color = i.Color
                    }).ToList(),
                    createdAt = o.OrderDate
                }).ToList();

                return Ok(new { success = true, data = new { orders = mappedOrders, totalCount = mappedOrders.Count } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching orders");
                return await LogErrorAndReturn(ex, "Error fetching orders");
            }
        }

        [HttpGet("{id}")]
        [RoleAuthorization("Admin", "Customer")]
        public async Task<IActionResult> GetOrderById(Guid id)
        {
            try
            {
                var order = await _orderService.GetOrderByIdAsync(id);
                if (order == null)
                    return NotFound(new { success = false, message = "Order not found" });

                if (!Request.IsAdmin() && order.UserId != Request.CallerId())
                    return NotFound(new { success = false, message = "Order not found" });

                // Map to frontend-expected format
                var mappedOrder = new
                {
                    id = order.Id,
                    orderNumber = order.OrderNumber,
                    userId = order.UserId,
                    customerName = order.UserName,
                    customerEmail = order.UserEmail,
                    isGuest = order.IsGuest,
                    source = order.Source,
                    status = order.OrderStatus,
                    subtotal = order.TotalAmount,
                    taxAmount = order.TaxAmount,
                    shippingAmount = order.ShippingAmount,
                    discountAmount = order.DiscountAmount,
                    totalAmount = order.FinalAmount,
                    paymentMethod = order.PaymentMethod,
                    paymentStatus = order.PaymentStatus,
                    shippingAddress = BuildShippingAddress(order),
                    billingAddress = !string.IsNullOrEmpty(order.BillingAddress) ? ParseAddress(order.BillingAddress) : null,
                    notes = order.CustomerNotes,
                    items = order.OrderItems?.Select(i => new
                    {
                        id = i.Id,
                        productId = i.ProductId,
                        productName = i.ProductName,
                        productSku = i.ProductSku,
                        productImage = i.ProductImage,
                        quantity = i.Quantity,
                        unitPrice = i.UnitPrice,
                        totalPrice = i.TotalPrice,
                        size = i.Size,
                        color = i.Color
                    }).ToList(),
                    createdAt = order.OrderDate,
                    // Status timestamps
                    confirmedAt = order.ConfirmedAt,
                    processingAt = order.ProcessingAt,
                    shippedAt = order.ShippedAt,
                    deliveredAt = order.DeliveredAt,
                    cancelledAt = order.CancelledAt,
                    deliveryAgentId = Request.IsAdmin() ? order.DeliveryAgentId : null
                };

                return Ok(new { success = true, data = mappedOrder });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching order");
                return await LogErrorAndReturn(ex, "Error fetching order");
            }
        }

        [HttpGet("order-number/{orderNumber}")]
        [RoleAuthorization("Admin", "Customer")]
        public async Task<IActionResult> GetOrderByOrderNumber(string orderNumber)
        {
            try
            {
                var order = await _orderService.GetOrderByOrderNumberAsync(orderNumber);
                if (order == null)
                    return NotFound(new { success = false, message = "Order not found" });

                if (!Request.IsAdmin() && order.UserId != Request.CallerId())
                    return NotFound(new { success = false, message = "Order not found" });

                return Ok(new { success = true, data = order });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching order");
                return await LogErrorAndReturn(ex, "Error fetching order");
            }
        }

        [HttpGet("user/{userId}")]
        [RoleAuthorization("Admin", "Customer", "DeliveryAgent")]
        public async Task<IActionResult> GetOrdersByUserId(Guid userId)
        {
            try
            {
                if (!Request.IsAdmin() && userId != Request.CallerId())
                    return StatusCode(403, new { success = false, message = "You can only see your own orders." });

                var orders = await _orderService.GetOrdersByUserIdAsync(userId);

                // Map to frontend-expected format
                var mappedOrders = orders.Select(o => new
                {
                    id = o.Id,
                    orderNumber = o.OrderNumber,
                    userId = o.UserId,
                    customerName = o.UserName,
                    customerEmail = o.UserEmail,
                    isGuest = o.IsGuest,
                    source = o.Source,
                    status = o.OrderStatus,
                    subtotal = o.TotalAmount,
                    taxAmount = o.TaxAmount,
                    shippingAmount = o.ShippingAmount,
                    discountAmount = o.DiscountAmount,
                    totalAmount = o.FinalAmount,
                    paymentMethod = o.PaymentMethod,
                    paymentStatus = o.PaymentStatus,
                    shippingAddress = BuildShippingAddress(o),
                    billingAddress = !string.IsNullOrEmpty(o.BillingAddress) ? ParseAddress(o.BillingAddress) : null,
                    notes = o.CustomerNotes,
                    items = o.OrderItems?.Select(i => new
                    {
                        id = i.Id,
                        productId = i.ProductId,
                        productName = i.ProductName,
                        productSku = i.ProductSku,
                        productImage = i.ProductImage,
                        quantity = i.Quantity,
                        unitPrice = i.UnitPrice,
                        totalPrice = i.TotalPrice,
                        size = i.Size,
                        color = i.Color
                    }).ToList(),
                    createdAt = o.OrderDate,
                    // Status timestamps
                    confirmedAt = o.ConfirmedAt,
                    processingAt = o.ProcessingAt,
                    shippedAt = o.ShippedAt,
                    deliveredAt = o.DeliveredAt,
                    cancelledAt = o.CancelledAt
                }).ToList();

                return Ok(new { success = true, data = new { orders = mappedOrders, totalCount = mappedOrders.Count } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching user orders");
                return await LogErrorAndReturn(ex, "Error fetching user orders");
            }
        }

        // Build the structured shipping address straight from the joined Addresses
        // row (includes phone + full lines). Falls back to parsing the legacy
        // concatenated string for older orders that lack the structured columns.
        private object? BuildShippingAddress(OrderDto o)
        {
            if (!string.IsNullOrEmpty(o.ShippingFullName) || !string.IsNullOrEmpty(o.ShippingAddressLine1))
            {
                return new
                {
                    fullName = o.ShippingFullName ?? "",
                    phone = o.ShippingPhone ?? "",
                    addressLine1 = o.ShippingAddressLine1 ?? "",
                    addressLine2 = o.ShippingAddressLine2 ?? "",
                    city = o.ShippingCity ?? "",
                    state = o.ShippingState ?? "",
                    postalCode = o.ShippingPostalCode ?? "",
                    country = string.IsNullOrEmpty(o.ShippingCountry) ? "India" : o.ShippingCountry
                };
            }
            return ParseAddress(o.ShippingAddress);
        }

        private object? ParseAddress(string? addressStr)
        {
            if (string.IsNullOrEmpty(addressStr)) return null;

            // Parse address string format: "FullName, AddressLine1, City, State PostalCode"
            var parts = addressStr.Split(new[] { ", " }, StringSplitOptions.None);
            if (parts.Length >= 4)
            {
                var cityStateZip = parts[3].Split(' ');
                return new
                {
                    fullName = parts[0],
                    addressLine1 = parts[1],
                    city = parts[2],
                    state = cityStateZip.Length > 0 ? cityStateZip[0] : "",
                    postalCode = cityStateZip.Length > 1 ? cityStateZip[1] : "",
                    country = "India",
                    phone = ""
                };
            }
            return new { fullName = addressStr, addressLine1 = "", city = "", state = "", postalCode = "", country = "", phone = "" };
        }

        [HttpGet("status/{status}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetOrdersByStatus(string status)
        {
            try
            {
                var orders = await _orderService.GetOrdersByStatusAsync(status);
                return Ok(new { success = true, data = orders, count = orders.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching orders by status");
                return await LogErrorAndReturn(ex, "Error fetching orders");
            }
        }

        [HttpPost]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> CreateOrder([FromBody] OrderCreateDto orderDto)
        {
            try
            {
                var orderId = await _orderService.CreateOrderAsync(orderDto);
                return CreatedAtAction(nameof(GetOrderById), new { id = orderId }, new { success = true, message = "Order created successfully", data = new { id = orderId } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating order");
                return await LogErrorAndReturn(ex, "Error creating order");
            }
        }

        /// <summary>
        /// Process checkout with direct address input
        /// </summary>
        [HttpPost("checkout")]
        public async Task<IActionResult> Checkout([FromBody] CheckoutDto checkoutDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid checkout data", errors = ModelState });

                if (Request.CallerId() is not { } callerId)
                    return Unauthorized(new { success = false, message = "Please sign in to place this order." });
                checkoutDto.UserId = callerId;

                if (checkoutDto.Items == null || !checkoutDto.Items.Any())
                    return BadRequest(new { success = false, message = "Cart is empty" });

                _logger.LogInformation("Processing checkout for user: {UserId}, Items: {Count}",
                    checkoutDto.UserId, checkoutDto.Items.Count);

                var result = await _orderService.ProcessCheckoutAsync(checkoutDto);

                if (!result.Success)
                {
                    _logger.LogWarning("Checkout failed: {Message}", result.Message);
                    return BadRequest(new { success = false, message = result.Message });
                }

                _logger.LogInformation("Order placed successfully: {OrderNumber}", result.OrderNumber);

                return Ok(new
                {
                    success = true,
                    message = "Order placed successfully",
                    data = new
                    {
                        orderId = result.OrderId,
                        orderNumber = result.OrderNumber
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing checkout for user: {UserId}", checkoutDto.UserId);
                return await LogErrorAndReturn(ex, "Error processing checkout");
            }
        }

        [HttpPut("{id}/status")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateOrderStatus(Guid id, [FromBody] OrderUpdateStatusDto statusDto)
        {
            try
            {
                var success = await _orderService.UpdateOrderStatusAsync(id, statusDto);
                if (!success)
                    return NotFound(new { success = false, message = "Order not found" });

                return Ok(new { success = true, message = "Order status updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating order status");
                return await LogErrorAndReturn(ex, "Error updating order status");
            }
        }

        /// <summary>
        /// Mark an order's payment as received (Paid). Allowed only once the
        /// order is Delivered - typically used to record COD cash collected.
        /// </summary>
        [HttpPut("{id}/mark-paid")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> MarkPaymentReceived(Guid id)
        {
            try
            {
                var (ok, error) = await _orderService.MarkPaymentReceivedAsync(id);
                if (!ok)
                    return BadRequest(new { success = false, message = error ?? "Could not mark payment received" });

                return Ok(new { success = true, message = "Payment marked as received" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking payment received");
                return await LogErrorAndReturn(ex, "Error updating payment status");
            }
        }

        [HttpPut("{id}/cancel")]
        [RoleAuthorization("Admin", "Customer")]
        public async Task<IActionResult> CancelOrder(Guid id)
        {
            try
            {
                var order = await _orderService.GetOrderByIdAsync(id);
                if (order == null || (!Request.IsAdmin() && order.UserId != Request.CallerId()))
                    return NotFound(new { success = false, message = "Order not found" });
                if (!Request.IsAdmin() && order.OrderStatus is not ("Pending" or "Confirmed"))
                    return BadRequest(new { success = false, message = "This order is already being prepared. Please contact us to cancel it." });

                var success = await _orderService.CancelOrderAsync(id);
                if (!success)
                    return BadRequest(new { success = false, message = "This order can no longer be cancelled." });

                return Ok(new { success = true, message = "Order cancelled successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error cancelling order");
                return await LogErrorAndReturn(ex, "Error cancelling order");
            }
        }

        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteOrder(Guid id)
        {
            try
            {
                var deleted = await _orderService.DeleteOrdersAsync(new[] { id });
                if (deleted == 0)
                    return NotFound(new { success = false, message = "Order not found" });

                return Ok(new { success = true, message = "Order deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting order");
                return await LogErrorAndReturn(ex, "Error deleting order");
            }
        }

        [HttpPost("bulk-delete")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> BulkDeleteOrders([FromBody] List<Guid> ids)
        {
            try
            {
                if (ids == null || ids.Count == 0)
                    return BadRequest(new { success = false, message = "No order ids provided" });

                var deleted = await _orderService.DeleteOrdersAsync(ids);
                return Ok(new { success = true, message = $"{deleted} order(s) deleted", data = new { deleted } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error bulk-deleting orders");
                return await LogErrorAndReturn(ex, "Error bulk-deleting orders");
            }
        }

        [HttpGet("dashboard/stats")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetDashboardStats()
        {
            try
            {
                var stats = await _orderService.GetDashboardStatsAsync();
                return Ok(new { success = true, data = stats });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching dashboard stats");
                return await LogErrorAndReturn(ex, "Error fetching dashboard stats");
            }
        }

        /// <summary>
        /// Process guest checkout without requiring authentication
        /// </summary>
        [HttpPost("guest-checkout")]
        [EnableRateLimiting(RateLimits.Visitor)]
        public async Task<IActionResult> GuestCheckout([FromBody] GuestCheckoutDto guestCheckoutDto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Invalid checkout data", errors = ModelState });

                if (guestCheckoutDto.Items == null || !guestCheckoutDto.Items.Any())
                    return BadRequest(new { success = false, message = "Cart is empty" });

                if (string.IsNullOrWhiteSpace(guestCheckoutDto.GuestEmail))
                    return BadRequest(new { success = false, message = "Email is required for guest checkout" });

                _logger.LogInformation("Processing guest checkout for email: {Email}, Items: {Count}",
                    guestCheckoutDto.GuestEmail, guestCheckoutDto.Items.Count);

                var result = await _orderService.ProcessGuestCheckoutAsync(guestCheckoutDto);

                if (!result.Success)
                {
                    _logger.LogWarning("Guest checkout failed: {Message}", result.Message);
                    return BadRequest(new { success = false, message = result.Message });
                }

                _logger.LogInformation("Guest order placed successfully: {OrderNumber}", result.OrderNumber);

                return Ok(new
                {
                    success = true,
                    message = "Order placed successfully",
                    data = new
                    {
                        orderId = result.OrderId,
                        orderNumber = result.OrderNumber
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing guest checkout for email: {Email}", guestCheckoutDto.GuestEmail);
                return await LogErrorAndReturn(ex, "Error processing guest checkout");
            }
        }

        /// <summary>
        /// Lookup guest order by email OR order number (or both for more specific match)
        /// </summary>
        [HttpPost("guest-order-lookup")]
        [EnableRateLimiting(RateLimits.SignIn)]
        public async Task<IActionResult> GuestOrderLookup([FromBody] GuestOrderLookupDto lookupDto)
        {
            try
            {
                // The answer holds a name, phone and address. An email address is easy to know, an order number is not.
                if (string.IsNullOrWhiteSpace(lookupDto.OrderNumber))
                    return BadRequest(new { success = false, message = "Please enter your order number. It is in your confirmation email." });

                var order = await _orderService.GetGuestOrderAsync(lookupDto.Email, lookupDto.OrderNumber);

                if (order == null)
                    return NotFound(new { success = false, message = "Order not found. Please check your details." });

                // Map to frontend-expected format
                var mappedOrder = new
                {
                    id = order.Id,
                    orderNumber = order.OrderNumber,
                    userId = order.UserId,
                    customerName = order.UserName,
                    customerEmail = order.UserEmail,
                    isGuest = order.IsGuest,
                    source = order.Source,
                    status = order.OrderStatus,
                    subtotal = order.TotalAmount,
                    taxAmount = order.TaxAmount,
                    shippingAmount = order.ShippingAmount,
                    discountAmount = order.DiscountAmount,
                    totalAmount = order.FinalAmount,
                    paymentMethod = order.PaymentMethod,
                    paymentStatus = order.PaymentStatus,
                    shippingAddress = BuildShippingAddress(order),
                    billingAddress = !string.IsNullOrEmpty(order.BillingAddress) ? ParseAddress(order.BillingAddress) : null,
                    notes = order.CustomerNotes,
                    items = order.OrderItems?.Select(i => new
                    {
                        id = i.Id,
                        productId = i.ProductId,
                        productName = i.ProductName,
                        productSku = i.ProductSku,
                        productImage = i.ProductImage,
                        quantity = i.Quantity,
                        unitPrice = i.UnitPrice,
                        totalPrice = i.TotalPrice,
                        size = i.Size,
                        color = i.Color
                    }).ToList(),
                    createdAt = order.OrderDate,
                    confirmedAt = order.ConfirmedAt,
                    processingAt = order.ProcessingAt,
                    shippedAt = order.ShippedAt,
                    deliveredAt = order.DeliveredAt,
                    cancelledAt = order.CancelledAt
                };

                return Ok(new { success = true, data = mappedOrder });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error looking up guest order");
                return await LogErrorAndReturn(ex, "Error looking up order");
            }
        }
    }
}
