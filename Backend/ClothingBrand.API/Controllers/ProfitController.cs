using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Cost prices and profit, for admins only. Buying prices are never part of the product data
    /// the public shop reads.
    /// </summary>
    [ApiController]
    [Route("api/profit")]
    [Produces("application/json")]
    [RoleAuthorization("Admin")]
    public class ProfitController : ApiControllerBase
    {
        private const string ScriptMissing = "Run the script 2026-12-20_AddProductCosts.sql on your database first, then open this page again.";

        private readonly IProfit _profit;
        private readonly ILogger<ProfitController> _logger;

        public ProfitController(IProfit profit, ILogger<ProfitController> logger)
        {
            _profit = profit;
            _logger = logger;
        }

        [HttpGet("costs")]
        public Task<IActionResult> Costs([FromQuery] Guid? productId) => Run("opening the cost prices", async () =>
            Ok(new { success = true, data = await _profit.GetCostsAsync(productId) }));

        [HttpPut("costs")]
        public Task<IActionResult> SaveCosts([FromBody] List<ProductCostSaveDto> costs) => Run("saving the cost prices", async () =>
            Ok(new { success = true, data = new { saved = await _profit.SaveCostsAsync(costs, UserId()) } }));

        /// <summary>All the costs of one product, as the product form has them.</summary>
        [HttpPut("costs/{productId:guid}")]
        public Task<IActionResult> SaveProductCosts(Guid productId, [FromBody] ProductCostsDto costs) => Run("saving the cost prices", async () =>
        {
            await _profit.SaveProductCostsAsync(productId, costs, UserId());
            return Ok(new { success = true });
        });

        [HttpPost("costs/fill-missing")]
        public Task<IActionResult> FillMissing() => Run("filling in the costs", async () =>
            Ok(new { success = true, data = new { filled = await _profit.FillMissingCostsAsync() } }));

        [HttpPut("stock-categories")]
        public Task<IActionResult> StockCategories([FromBody] List<StockCategoryDto> categories) => Run("saving the categories", async () =>
        {
            await _profit.SetStockCategoriesAsync(categories);
            return Ok(new { success = true });
        });

        [HttpGet("summary")]
        public Task<IActionResult> Summary([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? basis) =>
            Run("working out the profit", async () => Ok(new { success = true, data = await _profit.GetProfitLossAsync(from, to, basis) }));

        [HttpGet("products")]
        public Task<IActionResult> Products([FromQuery] string? from, [FromQuery] string? to) =>
            Run("working out the profit by product", async () => Ok(new { success = true, data = await _profit.GetProductProfitAsync(from, to) }));

        [HttpGet("orders")]
        public Task<IActionResult> Orders([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? source,
            [FromQuery] string? sort, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) =>
            Run("working out the profit by order", async () =>
                Ok(new { success = true, data = await _profit.GetOrderProfitAsync(from, to, source, sort, page, pageSize) }));

        [HttpGet("orders/{id:guid}")]
        public Task<IActionResult> Order(Guid id) => Run("working out the order's profit", async () =>
            await _profit.GetOrderProfitAsync(id) is { } order
                ? Ok(new { success = true, data = order })
                : NotFound(new { success = false, message = "That order was not found." }));

        private Guid UserId() => HttpContext.Items["UserId"] as Guid? ?? Guid.Empty;

        private async Task<IActionResult> Run(string doing, Func<Task<IActionResult>> action)
        {
            try
            {
                return await action();
            }
            catch (ProfitProblem problem)
            {
                return StatusCode(problem.Status, new { success = false, message = problem.Message });
            }
            catch (PostgresException ex) when (ex.SqlState is PostgresErrorCodes.UndefinedColumn or PostgresErrorCodes.UndefinedTable
                && (ex.MessageText.Contains("productcosts", StringComparison.OrdinalIgnoreCase)
                    || ex.MessageText.Contains("unitcost", StringComparison.OrdinalIgnoreCase)
                    || ex.MessageText.Contains("isstockpurchase", StringComparison.OrdinalIgnoreCase)))
            {
                return Conflict(new { success = false, message = ScriptMissing });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error {Doing}", doing);
                return await LogErrorAndReturn(ex, $"Something went wrong while {doing}.");
            }
        }
    }
}
