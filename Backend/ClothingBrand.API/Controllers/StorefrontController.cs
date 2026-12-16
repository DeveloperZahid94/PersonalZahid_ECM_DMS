using System.Text.Json;
using ClothingBrand.API.Attributes;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class StorefrontController : ApiControllerBase
    {
        private const int MaxLength = 200_000;

        private readonly IStorefront _storefront;
        private readonly ILogger<StorefrontController> _logger;

        public StorefrontController(IStorefront storefront, ILogger<StorefrontController> logger)
        {
            _storefront = storefront;
            _logger = logger;
        }

        /// <summary>
        /// What the shop shows (Public). Data is null until an admin saves something.
        /// </summary>
        [HttpGet]
        public async Task<IActionResult> Get()
        {
            try
            {
                var json = await _storefront.GetContentAsync();
                return Ok(new { success = true, data = json == null ? (JsonElement?)null : JsonSerializer.Deserialize<JsonElement>(json) });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching storefront content");
                return await LogErrorAndReturn(ex, "Error fetching shop design");
            }
        }

        /// <summary>
        /// Save what the shop shows (Admin)
        /// </summary>
        [HttpPut]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Save([FromBody] JsonElement content)
        {
            try
            {
                if (content.ValueKind != JsonValueKind.Object)
                    return BadRequest(new { success = false, message = "The shop design must be a JSON object" });

                var json = content.GetRawText();
                if (json.Length > MaxLength)
                    return BadRequest(new { success = false, message = "The shop design is too large. Upload pictures instead of pasting them." });

                if (!await _storefront.SaveContentAsync(json))
                    return Conflict(new { success = false, message = "Run Database/2026-12-16_AddStorefrontSettings.sql on the database, then save again." });

                return Ok(new { success = true, message = "Shop design saved" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error saving storefront content");
                return await LogErrorAndReturn(ex, "Error saving shop design");
            }
        }
    }
}
