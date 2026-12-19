using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Counter sales: an admin bills a customer who came to the store. The Super Admin chooses which
    /// admins may do it under Menu Access (Counter Sale), as with any other menu.
    /// The printable bill works for any order.
    /// </summary>
    [ApiController]
    [Route("api/counter-sales")]
    [Produces("application/json")]
    [RoleAuthorization("Admin")]
    public class CounterSalesController : ApiControllerBase
    {
        private const string ScriptMissing = "Run the script 2026-12-20_AddCounterSales.sql on your database first, then open this page again.";

        private readonly IOrder _orders;
        private readonly IEmailService _email;
        private readonly ILogger<CounterSalesController> _logger;

        public CounterSalesController(IOrder orders, IEmailService email, ILogger<CounterSalesController> logger)
        {
            _orders = orders;
            _email = email;
            _logger = logger;
        }

        [HttpGet("status")]
        public Task<IActionResult> Status() => Run("checking counter sales", gated: false, async () =>
            Ok(new { success = true, data = await _orders.GetCounterSaleStatusAsync(UserId()) }));

        [HttpGet("products")]
        public Task<IActionResult> Products() => Run("opening the products", gated: true, async () =>
            Ok(new { success = true, data = await _orders.GetCounterProductsAsync() }));

        [HttpPost("quote")]
        public Task<IActionResult> Quote([FromBody] CounterSaleDto sale) => Run("working out the bill", gated: true, async () =>
            Ok(new { success = true, data = await _orders.QuoteCounterSaleAsync(sale) }));

        [HttpPost]
        public Task<IActionResult> Create([FromBody] CounterSaleDto sale) => Run("saving the sale", gated: true, async () =>
        {
            var result = await _orders.CreateCounterSaleAsync(sale, UserId());
            return result.Duplicate ? Ok(new { success = true, data = result }) : StatusCode(201, new { success = true, data = result });
        });

        /// <summary>The printable bill of any order, online or at the store.</summary>
        [HttpGet("~/api/orders/{id:guid}/bill")]
        public Task<IActionResult> Bill(Guid id) => Run("opening the bill", gated: false, async () =>
            await _orders.GetBillAsync(id) is { } bill
                ? Ok(new { success = true, data = bill })
                : NotFound(new { success = false, message = "That order was not found." }));

        /// <summary>Emails the bill of an order to the customer. Only when an admin asks: never on its own.</summary>
        [HttpPost("~/api/orders/{id:guid}/bill/email")]
        public Task<IActionResult> EmailBill(Guid id, [FromBody] BillEmailDto body) => Run("emailing the bill", gated: false, async () =>
        {
            var to = (body?.Email ?? "").Trim();
            if (to.Length is 0 or > 150 || !System.Text.RegularExpressions.Regex.IsMatch(to, @"^[^@\s|\]\[]+@[^@\s|\]\[]+\.[^@\s|\]\[]+$"))
                return BadRequest(new { success = false, message = "Enter an email like name@example.com." });
            if (await _orders.GetBillAsync(id) is not { } bill)
                return NotFound(new { success = false, message = "That order was not found." });

            var sent = await _email.SendEmailAsync(new SendEmailRequest
            {
                To = to, Subject = Services.BillEmail.Subject(bill), HtmlBody = Services.BillEmail.Html(bill),
                TextBody = Services.BillEmail.Text(bill), EmailType = "Bill"
            });
            if (!sent.Success)
            {
                _logger.LogWarning("Bill {OrderNumber} was not emailed: {Error}", bill.OrderNumber, sent.ErrorMessage);
                var why = sent.ErrorMessage ?? "";
                return StatusCode(why.Contains("disabled", StringComparison.OrdinalIgnoreCase) || why.Contains("not configured", StringComparison.OrdinalIgnoreCase) ? 409 : 502, new
                {
                    success = false,
                    message = why.Contains("disabled", StringComparison.OrdinalIgnoreCase) || why.Contains("not configured", StringComparison.OrdinalIgnoreCase)
                        ? "Email is not set up yet. The Super Admin can set it up under Email Settings."
                        : "The email could not be sent. Check the address and try again."
                });
            }
            if (string.IsNullOrWhiteSpace(bill.CustomerEmail)) await _orders.RememberGuestEmailAsync(id, to);
            return Ok(new { success = true, message = $"Bill INV-{bill.OrderNumber} sent to {to}." });
        });

        /// <summary>Everything the courier labels of several orders need, in the order asked for (up to 100).</summary>
        [HttpPost("~/api/orders/labels")]
        public Task<IActionResult> Labels([FromBody] LabelRequestDto body) => Run("preparing the labels", gated: false, async () =>
        {
            var ids = (body?.OrderIds ?? new()).Distinct().ToList();
            if (ids.Count == 0) return BadRequest(new { success = false, message = "Choose at least one order." });
            if (ids.Count > 100) return BadRequest(new { success = false, message = "Print up to 100 labels at a time." });
            var bills = new List<OrderBillDto>();
            foreach (var id in ids)
                if (await _orders.GetBillAsync(id) is { } bill) bills.Add(bill);
            return Ok(new { success = true, data = bills });
        });

        private Guid UserId() => HttpContext.Items["UserId"] as Guid? ?? Guid.Empty;

        private async Task<IActionResult> Run(string doing, bool gated, Func<Task<IActionResult>> action)
        {
            try
            {
                if (gated)
                {
                    var status = await _orders.GetCounterSaleStatusAsync(UserId());
                    if (!status.Allowed)
                        return StatusCode(403, new { success = false, message = "You don't have access to Counter Sale. Ask the Super Admin to give it to you under Menu Access." });
                }
                return await action();
            }
            catch (CounterSaleProblem problem)
            {
                return BadRequest(new { success = false, message = problem.Message });
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedColumn)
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
