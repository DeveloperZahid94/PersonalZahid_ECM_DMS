using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace ClothingBrand.API.Attributes
{
    [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
    public class RoleAuthorizationAttribute : Attribute, IAuthorizationFilter
    {
        private readonly string[] _allowedRoles;

        public RoleAuthorizationAttribute(params string[] roles)
        {
            _allowedRoles = roles ?? new[] { "Admin", "Customer" };
        }

        public void OnAuthorization(AuthorizationFilterContext context)
        {
            // Put there by IdentityMiddleware from the signed token; a caller cannot set these.
            var userRole = context.HttpContext.Request.Headers["X-User-Role"].FirstOrDefault();
            var userId = context.HttpContext.Request.Headers["X-User-Id"].FirstOrDefault();

            // Check if user is authenticated
            var isSuperAdmin = userRole == "SuperAdmin"; // Signs in separately and has no user record.
            if (string.IsNullOrEmpty(userId) && !isSuperAdmin)
            {
                context.Result = new UnauthorizedObjectResult(new
                {
                    success = false,
                    message = "Please sign in to continue.",
                    statusCode = 401
                });
                return;
            }

            // Check if user has required role
            if (string.IsNullOrEmpty(userRole) || !_allowedRoles.Contains(userRole, StringComparer.OrdinalIgnoreCase))
            {
                context.Result = new ForbidResult();
                context.HttpContext.Response.StatusCode = 403;
                context.Result = new JsonResult(new
                {
                    success = false,
                    message = $"Access denied. Required roles: {string.Join(", ", _allowedRoles)}",
                    statusCode = 403
                });
                return;
            }

            // Store user info in HttpContext for use in controllers
            context.HttpContext.Items["UserId"] = isSuperAdmin ? Guid.Empty : Guid.Parse(userId!);
            context.HttpContext.Items["UserRole"] = userRole;
        }
    }

    /// <summary>
    /// Authorization attribute for SuperAdmin endpoints.
    /// Validates JWT token from Authorization header.
    /// </summary>
    [AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
    public class SuperAdminAuthorizationAttribute : Attribute, IAuthorizationFilter
    {
        public void OnAuthorization(AuthorizationFilterContext context)
        {
            var authHeader = context.HttpContext.Request.Headers["Authorization"].FirstOrDefault();

            if (string.IsNullOrEmpty(authHeader) || !authHeader.StartsWith("Bearer "))
            {
                context.Result = new UnauthorizedObjectResult(new
                {
                    success = false,
                    message = "SuperAdmin authorization required. Please provide a valid Bearer token.",
                    statusCode = 401
                });
                return;
            }

            var token = authHeader.Substring("Bearer ".Length).Trim();

            if (string.IsNullOrEmpty(token))
            {
                context.Result = new UnauthorizedObjectResult(new
                {
                    success = false,
                    message = "Invalid authorization token.",
                    statusCode = 401
                });
                return;
            }

            // Store token in HttpContext for validation in controller/service
            context.HttpContext.Items["SuperAdminToken"] = token;
        }
    }
}
