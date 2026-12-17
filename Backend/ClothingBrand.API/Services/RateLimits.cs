using System.Threading.RateLimiting;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// How often one internet address may call the addresses that anyone can reach. Generous on purpose:
    /// on mobile networks many customers share one address.
    /// </summary>
    public static class RateLimits
    {
        /// <summary>Passwords, codes and order lookups: things worth guessing.</summary>
        public const string SignIn = "sign-in";
        /// <summary>Forms a visitor can send: orders, questions, chat.</summary>
        public const string Visitor = "visitor";

        public static IServiceCollection AddRateLimits(this IServiceCollection services) => services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, stop) => await context.HttpContext.Response.WriteAsJsonAsync(
                new { success = false, message = "Too many tries. Please wait a minute and try again." }, stop);
            options.AddPolicy(SignIn, context => PerMinute(context, 30));
            options.AddPolicy(Visitor, context => PerMinute(context, 60));
        });

        private static RateLimitPartition<string> PerMinute(HttpContext context, int most)
            => RateLimitPartition.GetSlidingWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new SlidingWindowRateLimiterOptions { PermitLimit = most, Window = TimeSpan.FromMinutes(1), SegmentsPerWindow = 6 });
    }
}
