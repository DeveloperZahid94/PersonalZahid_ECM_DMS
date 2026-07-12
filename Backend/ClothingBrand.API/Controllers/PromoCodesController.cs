using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class PromoCodesController : ApiControllerBase
    {
        private readonly IPromoCode _promoCodeService;
        private readonly ILogger<PromoCodesController> _logger;

        public PromoCodesController(IPromoCode promoCodeService, ILogger<PromoCodesController> logger)
        {
            _promoCodeService = promoCodeService;
            _logger = logger;
        }

        /// <summary>List promo codes for a product. Admin-only.</summary>
        [HttpGet("product/{productId}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetByProduct(Guid productId)
        {
            try
            {
                var data = await _promoCodeService.GetByProductIdAsync(productId);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching promo codes for product {ProductId}", productId);
                return await LogErrorAndReturn(ex, "Error fetching promo codes");
            }
        }

        /// <summary>Public: active promo codes for a product (shown as a customer badge).</summary>
        [HttpGet("active/product/{productId}")]
        public async Task<IActionResult> GetActiveByProduct(Guid productId)
        {
            try
            {
                var data = await _promoCodeService.GetActiveByProductIdAsync(productId);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching active promo codes for product {ProductId}", productId);
                return await LogErrorAndReturn(ex, "Error fetching promo codes");
            }
        }

        /// <summary>Create a promo code. Admin-only.</summary>
        [HttpPost]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> Create([FromBody] PromoCodeSaveDto dto)
        {
            try
            {
                var created = await _promoCodeService.CreateAsync(dto);
                if (created == null)
                {
                    return BadRequest(new { success = false, message = "Failed to create promo code" });
                }
                return Ok(new { success = true, data = created, message = "Promo code created" });
            }
            catch (Npgsql.PostgresException ex) when (ex.SqlState == "23505")
            {
                return Conflict(new { success = false, message = "That code already exists. Codes must be unique across the store." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating promo code");
                return await LogErrorAndReturn(ex, "Error creating promo code");
            }
        }

        /// <summary>Update a promo code. Admin-only.</summary>
        [HttpPut("{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> Update(Guid id, [FromBody] PromoCodeSaveDto dto)
        {
            try
            {
                var ok = await _promoCodeService.UpdateAsync(id, dto);
                if (!ok)
                {
                    return NotFound(new { success = false, message = "Promo code not found or invalid input" });
                }
                return Ok(new { success = true, message = "Promo code updated" });
            }
            catch (Npgsql.PostgresException ex) when (ex.SqlState == "23505")
            {
                return Conflict(new { success = false, message = "That code already exists. Codes must be unique across the store." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating promo code");
                return await LogErrorAndReturn(ex, "Error updating promo code");
            }
        }

        /// <summary>Delete a promo code. Admin-only.</summary>
        [HttpDelete("{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> Delete(Guid id)
        {
            try
            {
                var ok = await _promoCodeService.DeleteAsync(id);
                if (!ok)
                {
                    return NotFound(new { success = false, message = "Promo code not found" });
                }
                return Ok(new { success = true, message = "Promo code deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting promo code");
                return await LogErrorAndReturn(ex, "Error deleting promo code");
            }
        }

        /// <summary>
        /// Public: validate a code against the current cart and return the
        /// computed discount. Frontend trusts these numbers for the price
        /// summary; the checkout endpoint must re-call this before writing the
        /// order so a tampered request can't fake the discount.
        /// </summary>
        [HttpPost("apply")]
        public async Task<IActionResult> Apply([FromBody] ApplyPromoCodeRequestDto request)
        {
            try
            {
                var result = await _promoCodeService.ApplyCodeAsync(request);
                return Ok(new { success = true, data = result });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error applying promo code");
                return await LogErrorAndReturn(ex, "Error applying promo code");
            }
        }
    }
}
