using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    [RoleAuthorization("Customer")]
    public class CartController : ApiControllerBase
    {
        private readonly ICart _cartService;
        private readonly ILogger<CartController> _logger;

        public CartController(ICart cartService, ILogger<CartController> logger)
        {
            _cartService = cartService;
            _logger = logger;
        }

        /// <summary>
        /// Get current user's cart
        /// </summary>
        [HttpGet("my-cart")]
        public async Task<IActionResult> GetMyCart()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Fetching cart for user: {UserId}", userId);

                var cart = await _cartService.GetCartByUserIdAsync(userId);
                return Ok(new { success = true, data = cart });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching cart");
                return await LogErrorAndReturn(ex, "Error fetching cart");
            }
        }

        /// <summary>
        /// Add item to cart
        /// </summary>
        [HttpPost("add")]
        public async Task<IActionResult> AddToCart([FromBody] AddToCartDto cartItemDto)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Adding product {ProductId} to cart for user {UserId}", cartItemDto.ProductId, userId);

                var success = await _cartService.AddToCartAsync(userId, cartItemDto);
                if (!success)
                    return BadRequest(new { success = false, message = "Failed to add item to cart" });

                return Ok(new { success = true, message = "Item added to cart successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error adding to cart");
                return await LogErrorAndReturn(ex, "Error adding to cart");
            }
        }

        /// <summary>
        /// Update cart item quantity
        /// </summary>
        [HttpPut("items/{cartItemId}")]
        public async Task<IActionResult> UpdateCartItem(Guid cartItemId, [FromBody] UpdateCartItemDto updateDto)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Updating cart item {CartItemId} for user {UserId}", cartItemId, userId);

                var success = await _cartService.UpdateCartItemAsync(cartItemId, updateDto);
                if (!success)
                    return NotFound(new { success = false, message = "Cart item not found" });

                return Ok(new { success = true, message = "Cart item updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating cart item");
                return await LogErrorAndReturn(ex, "Error updating cart item");
            }
        }

        /// <summary>
        /// Remove item from cart
        /// </summary>
        [HttpDelete("items/{cartItemId}")]
        public async Task<IActionResult> RemoveFromCart(Guid cartItemId)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Removing cart item {CartItemId} for user {UserId}", cartItemId, userId);

                var success = await _cartService.RemoveFromCartAsync(cartItemId);
                if (!success)
                    return NotFound(new { success = false, message = "Cart item not found" });

                return Ok(new { success = true, message = "Item removed from cart" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error removing from cart");
                return await LogErrorAndReturn(ex, "Error removing from cart");
            }
        }

        /// <summary>
        /// Clear all items from cart
        /// </summary>
        [HttpDelete("clear")]
        public async Task<IActionResult> ClearCart()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Clearing cart for user {UserId}", userId);

                await _cartService.ClearCartAsync(userId);
                return Ok(new { success = true, message = "Cart cleared successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error clearing cart");
                return await LogErrorAndReturn(ex, "Error clearing cart");
            }
        }
    }
}
