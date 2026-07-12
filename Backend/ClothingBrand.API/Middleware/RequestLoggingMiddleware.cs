using System.Diagnostics;

namespace ClothingBrand.API.Middleware
{
    public class RequestLoggingMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<RequestLoggingMiddleware> _logger;

        public RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            var stopwatch = Stopwatch.StartNew();
            var requestPath = context.Request.Path;
            var requestMethod = context.Request.Method;
            var userId = context.Request.Headers["X-User-Id"].FirstOrDefault() ?? "Anonymous";

            _logger.LogInformation("Started {Method} {Path} for User: {UserId}", requestMethod, requestPath, userId);

            try
            {
                await _next(context);
                stopwatch.Stop();

                _logger.LogInformation(
                    "Completed {Method} {Path} with {StatusCode} in {ElapsedMilliseconds}ms for User: {UserId}",
                    requestMethod,
                    requestPath,
                    context.Response.StatusCode,
                    stopwatch.ElapsedMilliseconds,
                    userId
                );
            }
            catch (Exception ex)
            {
                stopwatch.Stop();
                _logger.LogError(ex,
                    "Failed {Method} {Path} after {ElapsedMilliseconds}ms for User: {UserId}",
                    requestMethod,
                    requestPath,
                    stopwatch.ElapsedMilliseconds,
                    userId
                );
                throw;
            }
        }
    }
}
