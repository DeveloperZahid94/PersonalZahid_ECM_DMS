using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Base controller providing common functionality including error logging
    /// </summary>
    public abstract class ApiControllerBase : ControllerBase
    {
        /// <summary>
        /// Logs an error to the database and returns a StatusCode response
        /// </summary>
        protected async Task<IActionResult> LogErrorAndReturn(
            Exception ex,
            string userMessage,
            int statusCode = 500,
            string? source = null)
        {
            try
            {
                var errorLogService = HttpContext.RequestServices.GetService<IErrorLog>();
                if (errorLogService != null)
                {
                    // Get user info if authenticated
                    Guid? userId = null;
                    string? username = null;

                    if (User?.Identity?.IsAuthenticated == true)
                    {
                        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                        if (Guid.TryParse(userIdClaim, out var parsedUserId))
                        {
                            userId = parsedUserId;
                        }
                        username = User.FindFirst(ClaimTypes.Email)?.Value
                            ?? User.FindFirst(ClaimTypes.Name)?.Value;
                    }

                    // Determine severity based on exception type and status code
                    var severity = DetermineSeverity(ex, statusCode);

                    var errorLog = new ErrorLogCreateDto
                    {
                        ErrorType = ex.GetType().Name,
                        ErrorMessage = ex.Message,
                        StackTrace = ex.StackTrace,
                        Endpoint = Request.Path.Value,
                        HttpMethod = Request.Method,
                        RequestPath = Request.Path + Request.QueryString,
                        QueryString = Request.QueryString.Value,
                        UserId = userId,
                        Username = username,
                        IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
                        UserAgent = Request.Headers.UserAgent.ToString(),
                        Source = source ?? GetType().Name,
                        Severity = severity
                    };

                    await errorLogService.LogErrorAsync(errorLog);
                }
            }
            catch
            {
                // Silently fail - don't let logging errors affect the response
            }

            return StatusCode(statusCode, new
            {
                success = false,
                message = userMessage,
                // Technical details help while developing; visitors of a live shop must not see them.
                error = HttpContext.RequestServices.GetRequiredService<IHostEnvironment>().IsDevelopment() ? ex.Message : null
            });
        }

        private static string DetermineSeverity(Exception ex, int statusCode)
        {
            // Critical errors
            if (ex is OutOfMemoryException || ex is StackOverflowException)
                return "Critical";

            if (ex.Message.Contains("database", StringComparison.OrdinalIgnoreCase) ||
                ex.Message.Contains("connection", StringComparison.OrdinalIgnoreCase))
                return "Critical";

            // Based on status code
            return statusCode switch
            {
                >= 500 => "Error",
                >= 400 and < 500 => "Warning",
                _ => "Info"
            };
        }
    }
}
