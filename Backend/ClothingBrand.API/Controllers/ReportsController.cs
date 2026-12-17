using ClothingBrand.API.Attributes;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    [RoleAuthorization("Admin")]
    public class ReportsController : ApiControllerBase
    {
        private readonly IReports _reportsService;
        private readonly ILogger<ReportsController> _logger;

        public ReportsController(IReports reportsService, ILogger<ReportsController> logger)
        {
            _reportsService = reportsService;
            _logger = logger;
        }

        /// <summary>
        /// Get daily sales report for a date range
        /// </summary>
        [HttpGet("sales/daily")]
        public async Task<IActionResult> GetDailySalesReport([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            try
            {
                var start = startDate ?? DateTime.UtcNow.AddDays(-30);
                var end = endDate ?? DateTime.UtcNow;

                var report = await _reportsService.GetDailySalesReportAsync(start, end);
                return Ok(new { success = true, data = report, startDate = start, endDate = end });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating daily sales report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get product sales report
        /// </summary>
        [HttpGet("sales/products")]
        public async Task<IActionResult> GetProductSalesReport([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            try
            {
                var report = await _reportsService.GetProductSalesReportAsync(startDate, endDate);
                return Ok(new { success = true, data = report, count = report.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating product sales report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get category sales report
        /// </summary>
        [HttpGet("sales/categories")]
        public async Task<IActionResult> GetCategorySalesReport([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            try
            {
                var report = await _reportsService.GetCategorySalesReportAsync(startDate, endDate);
                return Ok(new { success = true, data = report, count = report.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating category sales report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get customer report - all customers with order statistics
        /// </summary>
        [HttpGet("customers")]
        public async Task<IActionResult> GetCustomerReport()
        {
            try
            {
                var report = await _reportsService.GetCustomerReportAsync();
                return Ok(new { success = true, data = report, count = report.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating customer report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get top customers by total spent
        /// </summary>
        [HttpGet("customers/top")]
        public async Task<IActionResult> GetTopCustomers([FromQuery] int top = 10)
        {
            try
            {
                var report = await _reportsService.GetTopCustomersReportAsync(top);
                return Ok(new { success = true, data = report, count = report.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating top customers report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get order status distribution report
        /// </summary>
        [HttpGet("orders/status-distribution")]
        public async Task<IActionResult> GetOrderStatusReport()
        {
            try
            {
                var report = await _reportsService.GetOrderStatusReportAsync();
                return Ok(new { success = true, data = report });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating order status report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get monthly revenue report for a specific year
        /// </summary>
        [HttpGet("revenue/monthly")]
        public async Task<IActionResult> GetMonthlyRevenueReport([FromQuery] int? year)
        {
            try
            {
                var reportYear = year ?? DateTime.UtcNow.Year;
                var report = await _reportsService.GetMonthlyRevenueReportAsync(reportYear);
                return Ok(new { success = true, data = report, year = reportYear });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating monthly revenue report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get stock level report - shows all products with stock status
        /// </summary>
        [HttpGet("inventory/stock-levels")]
        public async Task<IActionResult> GetStockLevelReport()
        {
            try
            {
                var report = await _reportsService.GetStockLevelReportAsync();
                return Ok(new { success = true, data = report, count = report.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating stock level report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }

        /// <summary>
        /// Get revenue by payment method
        /// </summary>
        [HttpGet("revenue/payment-methods")]
        public async Task<IActionResult> GetRevenueByPaymentMethod([FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate)
        {
            try
            {
                var report = await _reportsService.GetRevenueByPaymentMethodAsync(startDate, endDate);
                return Ok(new { success = true, data = report });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating payment method report");
                return await LogErrorAndReturn(ex, "Error generating report");
            }
        }
    }
}
