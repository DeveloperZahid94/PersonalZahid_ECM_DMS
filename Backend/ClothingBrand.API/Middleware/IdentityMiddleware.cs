using System.Security.Claims;
using ClothingBrand.API.Services;

namespace ClothingBrand.API.Middleware
{
    /// <summary>
    /// Decides who is calling, from the signed token only. The controllers read X-User-Id and
    /// X-User-Role, so whatever the caller put there is thrown away and replaced by what the token proves.
    /// </summary>
    public class IdentityMiddleware
    {
        public const string IdHeader = "X-User-Id";
        public const string RoleHeader = "X-User-Role";

        private readonly RequestDelegate _next;

        public IdentityMiddleware(RequestDelegate next) => _next = next;

        public async Task InvokeAsync(HttpContext context, UserTokens tokens)
        {
            var headers = context.Request.Headers;
            headers.Remove(IdHeader);
            headers.Remove(RoleHeader);

            if (context.User.Identity?.IsAuthenticated == true)
            {
                if (context.User.FindFirstValue(ClaimTypes.Role) == "SuperAdmin")
                {
                    headers[RoleHeader] = "SuperAdmin";
                }
                else if (await tokens.FindAsync(context.User) is var (id, role))
                {
                    headers[IdHeader] = id.ToString();
                    headers[RoleHeader] = role;
                }
            }

            await _next(context);
        }
    }

    public static class CallerExtensions
    {
        /// <summary>The signed-in user's id, or null for a visitor.</summary>
        public static Guid? CallerId(this HttpRequest request)
            => Guid.TryParse(request.Headers[IdentityMiddleware.IdHeader].FirstOrDefault(), out var id) ? id : null;

        public static bool IsAdmin(this HttpRequest request)
            => request.Headers[IdentityMiddleware.RoleHeader] == "Admin";
    }
}
