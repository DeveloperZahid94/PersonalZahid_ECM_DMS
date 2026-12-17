using System.Net;
using System.Security.Claims;
using System.Text.Json;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.Middleware
{
    public class ErrorHandlingMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<ErrorHandlingMiddleware> _logger;

        public ErrorHandlingMiddleware(RequestDelegate next, ILogger<ErrorHandlingMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context, IErrorLog errorLogService)
        {
            try
            {
                await _next(context);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "An unhandled exception occurred: {Message}", ex.Message);

                // Log to database
                await LogErrorToDatabaseAsync(context, ex, errorLogService);

                await HandleExceptionAsync(context, ex);
            }
        }

        private async Task LogErrorToDatabaseAsync(HttpContext context, Exception exception, IErrorLog errorLogService)
        {
            try
            {
                // Get user info if authenticated
                Guid? userId = null;
                string? username = null;

                if (context.User?.Identity?.IsAuthenticated == true)
                {
                    var userIdClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                    if (Guid.TryParse(userIdClaim, out var parsedUserId))
                    {
                        userId = parsedUserId;
                    }
                    username = context.User.FindFirst(ClaimTypes.Email)?.Value
                        ?? context.User.FindFirst(ClaimTypes.Name)?.Value;
                }

                // Get request body (only for non-sensitive endpoints)
                string? requestBody = null;
                var endpoint = context.Request.Path.Value?.ToLower() ?? "";
                var isSensitive = endpoint.Contains("login") ||
                                  endpoint.Contains("password") ||
                                  endpoint.Contains("auth");

                if (!isSensitive && context.Request.Body.CanSeek)
                {
                    context.Request.Body.Position = 0;
                    using var reader = new StreamReader(context.Request.Body, leaveOpen: true);
                    requestBody = await reader.ReadToEndAsync();
                    context.Request.Body.Position = 0;

                    // Truncate if too long
                    if (requestBody?.Length > 4000)
                    {
                        requestBody = requestBody.Substring(0, 4000) + "...[truncated]";
                    }
                }

                // Determine severity
                var severity = exception switch
                {
                    ArgumentNullException => "Warning",
                    ArgumentException => "Warning",
                    UnauthorizedAccessException => "Warning",
                    KeyNotFoundException => "Info",
                    InvalidOperationException => "Error",
                    _ => "Error"
                };

                // Check if it's critical (server errors)
                if (exception is OutOfMemoryException ||
                    exception is StackOverflowException ||
                    exception.Message.Contains("database", StringComparison.OrdinalIgnoreCase) ||
                    exception.Message.Contains("connection", StringComparison.OrdinalIgnoreCase))
                {
                    severity = "Critical";
                }

                var errorLog = new ErrorLogCreateDto
                {
                    ErrorType = exception.GetType().Name,
                    ErrorMessage = exception.Message,
                    StackTrace = exception.StackTrace,
                    Endpoint = context.Request.Path.Value,
                    HttpMethod = context.Request.Method,
                    RequestPath = context.Request.Path + context.Request.QueryString,
                    RequestBody = isSensitive ? "[REDACTED]" : requestBody,
                    QueryString = context.Request.QueryString.Value,
                    UserId = userId,
                    Username = username,
                    IpAddress = context.Connection.RemoteIpAddress?.ToString(),
                    UserAgent = context.Request.Headers.UserAgent.ToString(),
                    Source = "ErrorHandlingMiddleware",
                    Severity = severity
                };

                await errorLogService.LogErrorAsync(errorLog);
            }
            catch (Exception logEx)
            {
                // Don't throw - just log to file if DB logging fails
                _logger.LogError(logEx, "Failed to log error to database");
            }
        }

        private static Task HandleExceptionAsync(HttpContext context, Exception exception)
        {
            context.Response.ContentType = "application/json";
            context.Response.StatusCode = exception switch
            {
                ArgumentNullException => (int)HttpStatusCode.BadRequest,
                ArgumentException => (int)HttpStatusCode.BadRequest,
                UnauthorizedAccessException => (int)HttpStatusCode.Unauthorized,
                KeyNotFoundException => (int)HttpStatusCode.NotFound,
                _ => (int)HttpStatusCode.InternalServerError
            };

            var response = new
            {
                success = false,
                message = context.Response.StatusCode != 500 || context.RequestServices.GetRequiredService<IHostEnvironment>().IsDevelopment()
                    ? exception.Message
                    : "Something went wrong. Please try again.",
                statusCode = context.Response.StatusCode,
                timestamp = DateTime.UtcNow
            };

            var jsonResponse = JsonSerializer.Serialize(response, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            });

            return context.Response.WriteAsync(jsonResponse);
        }
    }
}
