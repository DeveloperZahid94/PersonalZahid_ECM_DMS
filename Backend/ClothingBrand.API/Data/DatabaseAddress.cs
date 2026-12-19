using Microsoft.AspNetCore.WebUtilities;
using Npgsql;

namespace ClothingBrand.API.Data
{
    /// <summary>
    /// Render and Neon give the database as an address (postgresql://user:password@host/name?sslmode=require),
    /// which Npgsql cannot read. DATABASE_URL, when set, replaces ConnectionStrings:DefaultConnection.
    /// </summary>
    public static class DatabaseAddress
    {
        public static void Apply(ConfigurationManager configuration)
        {
            var value = configuration["DATABASE_URL"];
            if (string.IsNullOrWhiteSpace(value)) value = configuration.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(value)) return;
            configuration["ConnectionStrings:DefaultConnection"] = ToConnectionString(value.Trim());
        }

        public static string ToConnectionString(string value)
        {
            if (!value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
                !value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
                return value;

            var address = new Uri(value);
            var user = address.UserInfo.Split(':', 2);
            var builder = new NpgsqlConnectionStringBuilder
            {
                Host = address.Host,
                Port = address.Port > 0 ? address.Port : 5432,
                Database = Uri.UnescapeDataString(address.AbsolutePath.Trim('/')),
                Username = Uri.UnescapeDataString(user[0]),
                Password = user.Length > 1 ? Uri.UnescapeDataString(user[1]) : null
            };

            // Neon's "-pooler" address shares connections between apps. This API keeps its own pool, and
            // demo mode and the start-up setup need a connection of their own, so it uses the direct one.
            if (builder.Host.EndsWith(".neon.tech", StringComparison.OrdinalIgnoreCase))
                builder.Host = builder.Host.Replace("-pooler.", ".", StringComparison.OrdinalIgnoreCase);

            var options = QueryHelpers.ParseQuery(address.Query);
            if (options.TryGetValue("sslmode", out var mode))
            {
                builder.SslMode = mode.ToString().ToLowerInvariant() switch
                {
                    "disable" => SslMode.Disable,
                    "allow" => SslMode.Allow,
                    "prefer" => SslMode.Prefer,
                    "verify-ca" => SslMode.VerifyCA,
                    "verify-full" => SslMode.VerifyFull,
                    _ => SslMode.Require
                };
            }
            return builder.ConnectionString;
        }
    }
}
