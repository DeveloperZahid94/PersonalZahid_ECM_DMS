using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using ClothingBrand.API.DTO;
using Dapper;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// Signs the token a user gets at sign-in, and checks on each request that its user still exists.
    /// A token stops working when the account is switched off, its role changes or its password changes.
    /// </summary>
    public class UserTokens
    {
        private const string PasswordMark = "pwd";
        private static readonly TimeSpan CheckEvery = TimeSpan.FromSeconds(20);

        private readonly IConfiguration _configuration;
        private readonly IMemoryCache _cache;

        public UserTokens(IConfiguration configuration, IMemoryCache cache)
        {
            _configuration = configuration;
            _cache = cache;
        }

        /// <summary>Adds a signed token to a sign-in answer.</summary>
        public async Task<AuthResponseDto> SignAsync(AuthResponseDto user)
        {
            _cache.Remove(CacheKey(user.UserId));
            var account = await ReadAsync(user.UserId) ?? throw new InvalidOperationException("The account is not active.");

            var hours = account.Role switch
            {
                "Admin" => 12,
                "DeliveryAgent" => 24 * 7,
                _ => 24 * 30
            };
            if (user.IsImpersonated) hours = 2;

            var settings = _configuration.GetSection("JwtSettings");
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(settings["SecretKey"]!));
            var token = new JwtSecurityToken(
                issuer: settings["Issuer"],
                audience: settings["Audience"],
                claims:
                [
                    new Claim(ClaimTypes.NameIdentifier, user.UserId.ToString()),
                    new Claim(ClaimTypes.Role, account.Role),
                    new Claim(ClaimTypes.Email, user.Email),
                    new Claim(PasswordMark, account.Mark),
                    new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
                ],
                expires: DateTime.UtcNow.AddHours(hours),
                signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

            user.Token = new JwtSecurityTokenHandler().WriteToken(token);
            return user;
        }

        /// <summary>The user a verified token belongs to, or null when the token no longer counts.</summary>
        public async Task<(Guid Id, string Role)?> FindAsync(ClaimsPrincipal principal)
        {
            if (!Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return null;

            var account = await _cache.GetOrCreateAsync(CacheKey(id), entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = CheckEvery;
                return ReadAsync(id);
            });

            return account != null
                && account.Role == principal.FindFirstValue(ClaimTypes.Role)
                && account.Mark == principal.FindFirstValue(PasswordMark)
                ? (id, account.Role)
                : null;
        }

        private static string CacheKey(Guid id) => $"user-token:{id}";

        /// <summary>Always reads the real store: accounts are never taken from the demo database.</summary>
        private async Task<Account?> ReadAsync(Guid id)
        {
            await using var connection = new NpgsqlConnection(_configuration.GetConnectionString("DefaultConnection"));
            var row = await connection.QueryFirstOrDefaultAsync<(string Role, string? PasswordHash)>(
                "SELECT Role, PasswordHash FROM Users WHERE Id = @id AND IsActive", new { id });
            if (row.Role == null) return null;

            var mark = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(row.PasswordHash ?? "")))[..16];
            return new Account(row.Role, mark);
        }

        private sealed record Account(string Role, string Mark);
    }
}
