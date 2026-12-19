using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// The expense tracker, for admins: day-to-day expenses (paid in full, part paid or on credit),
    /// suppliers with what is owed to them and the advances they hold, and the expense report.
    /// </summary>
    [ApiController]
    [Route("api/expenses")]
    [Produces("application/json")]
    [RoleAuthorization("Admin")]
    public class ExpensesController : ApiControllerBase
    {
        private const string ScriptMissing = "Run the script 2026-12-19_AddExpenseTracker.sql on your database first, then open this page again.";

        private readonly IExpense _expenses;
        private readonly ILogger<ExpensesController> _logger;

        public ExpensesController(IExpense expenses, ILogger<ExpensesController> logger)
        {
            _expenses = expenses;
            _logger = logger;
        }

        // ------------------------------------------------------------------ expenses

        [HttpGet]
        public Task<IActionResult> List([FromQuery] ExpenseListQuery query) => Run("opening the expenses", async () =>
            Ok(new { success = true, data = await _expenses.ListAsync(query) }));

        [HttpGet("{id:guid}")]
        public Task<IActionResult> Get(Guid id) => Run("opening an expense", async () =>
            await _expenses.GetAsync(id) is { } expense
                ? Ok(new { success = true, data = expense })
                : NotFound(new { success = false, message = "That expense was not found." }));

        [HttpPost]
        public Task<IActionResult> Create([FromBody] ExpenseSaveDto expense) => Run("saving the expense", async () =>
        {
            var saved = await _expenses.CreateAsync(expense, UserId());
            return saved.Duplicate ? Ok(new { success = true, data = saved }) : StatusCode(201, new { success = true, data = saved });
        });

        [HttpPut("{id:guid}")]
        public Task<IActionResult> Update(Guid id, [FromBody] ExpenseSaveDto expense) => Run("saving the expense", async () =>
            Ok(new { success = true, data = await _expenses.UpdateAsync(id, expense) }));

        [HttpPost("{id:guid}/payments")]
        public Task<IActionResult> Pay(Guid id, [FromBody] ExpensePayDto payment) => Run("recording the payment", async () =>
            Ok(new { success = true, data = await _expenses.PayAsync(id, payment, UserId()) }));

        [HttpPost("{id:guid}/void")]
        public Task<IActionResult> Void(Guid id, [FromBody] ExpenseVoidDto body) => Run("voiding the expense", async () =>
        {
            await _expenses.VoidAsync(id, body.Reason, UserId());
            return Ok(new { success = true });
        });

        [HttpPost("payments/{paymentId:guid}/void")]
        public Task<IActionResult> VoidPayment(Guid paymentId, [FromBody] ExpenseVoidDto body) => Run("voiding the payment", async () =>
        {
            await _expenses.VoidPaymentAsync(paymentId, body.Reason, UserId());
            return Ok(new { success = true });
        });

        [HttpGet("categories")]
        public Task<IActionResult> Categories() => Run("opening the categories", async () =>
            Ok(new { success = true, data = await _expenses.GetCategoriesAsync() }));

        // ------------------------------------------------------------------ suppliers

        [HttpGet("suppliers")]
        public Task<IActionResult> Suppliers([FromQuery] bool archived = false) => Run("opening the suppliers", async () =>
            Ok(new { success = true, data = await _expenses.GetSuppliersAsync(archived) }));

        [HttpGet("suppliers/{id:guid}")]
        public Task<IActionResult> Supplier(Guid id) => Run("opening the supplier", async () =>
            await _expenses.GetSupplierLedgerAsync(id) is { } ledger
                ? Ok(new { success = true, data = ledger })
                : NotFound(new { success = false, message = "That supplier was not found." }));

        [HttpPost("suppliers")]
        public Task<IActionResult> AddSupplier([FromBody] SupplierSaveDto supplier) => Run("saving the supplier", async () =>
            StatusCode(201, new { success = true, data = await _expenses.SaveSupplierAsync(null, supplier) }));

        [HttpPut("suppliers/{id:guid}")]
        public Task<IActionResult> SaveSupplier(Guid id, [FromBody] SupplierSaveDto supplier) => Run("saving the supplier", async () =>
            Ok(new { success = true, data = await _expenses.SaveSupplierAsync(id, supplier) }));

        [HttpPost("suppliers/{id:guid}/archive")]
        public Task<IActionResult> ArchiveSupplier(Guid id) => Run("archiving the supplier", async () =>
        {
            await _expenses.ArchiveSupplierAsync(id);
            return Ok(new { success = true });
        });

        [HttpPost("suppliers/{id:guid}/restore")]
        public Task<IActionResult> RestoreSupplier(Guid id) => Run("restoring the supplier", async () =>
        {
            await _expenses.RestoreSupplierAsync(id);
            return Ok(new { success = true });
        });

        [HttpPost("suppliers/{id:guid}/advances")]
        public Task<IActionResult> GiveAdvance(Guid id, [FromBody] SupplierAdvanceDto advance) => Run("recording the advance", async () =>
            Ok(new { success = true, data = await _expenses.GiveAdvanceAsync(id, advance, UserId()) }));

        // ------------------------------------------------------------------ report

        [HttpGet("report")]
        public Task<IActionResult> Report([FromQuery] string? from, [FromQuery] string? to) => Run("making the expense report", async () =>
            Ok(new { success = true, data = await _expenses.GetReportAsync(from, to) }));

        // ------------------------------------------------------------------

        private Guid UserId() => HttpContext.Items["UserId"] as Guid? ?? Guid.Empty;

        private async Task<IActionResult> Run(string doing, Func<Task<IActionResult>> action)
        {
            try
            {
                if (!await _expenses.IsInstalledAsync())
                    return Conflict(new { success = false, message = ScriptMissing });
                return await action();
            }
            catch (ExpenseProblem problem)
            {
                return StatusCode(problem.Status, new { success = false, message = problem.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error {Doing}", doing);
                return await LogErrorAndReturn(ex, $"Something went wrong while {doing}.");
            }
        }
    }
}
