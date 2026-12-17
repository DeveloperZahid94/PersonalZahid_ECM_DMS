namespace ClothingBrand.API.Demo
{
    /// <summary>
    /// Whether the current request works on the demo database. Held in an AsyncLocal rather
    /// than read from HttpContext because some requests start background work (order emails)
    /// that outlives them: that work must stay in demo mode too, or it would act on the real store.
    /// </summary>
    public static class DemoMode
    {
        public const string Header = "X-Demo-Mode";

        private static readonly AsyncLocal<bool> Active = new();

        // Identity, permissions, branding and super-admin tools always use the real store.
        private static readonly string[] AlwaysReal =
        [
            "/api/auth", "/api/superadmin", "/api/menuaccess", "/api/brand", "/api/emailservice", "/api/messaging", "/api/webhooks", "/api/demo"
        ];

        public static bool IsActive => Active.Value;

        public static IApplicationBuilder UseDemoMode(this IApplicationBuilder app)
            => app.Use(async (context, next) =>
            {
                Active.Value = context.Request.Headers[Header] == "1"
                    && context.Request.Path.StartsWithSegments("/api")
                    && !AlwaysReal.Any(prefix => context.Request.Path.StartsWithSegments(prefix, StringComparison.OrdinalIgnoreCase));
                await next();
            });
    }
}
