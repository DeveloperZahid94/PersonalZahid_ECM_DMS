using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Dapper;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Npgsql;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// Render's free plan forgets every file it was given each time it restarts or sleeps. With
    /// Storage:Database on, uploaded pictures are also kept in the database (always the real store's,
    /// never the demo one) and are written back to disk the first time someone asks for them.
    /// With it off, as on a server of your own, nothing here does anything.
    /// </summary>
    public sealed partial class UploadStore
    {
        private readonly string _database;
        private readonly string _root;
        private volatile bool _ready;

        public UploadStore(IConfiguration configuration, IWebHostEnvironment environment)
        {
            Enabled = configuration.GetValue<bool>("Storage:Database");
            _database = configuration.GetConnectionString("DefaultConnection") ?? "";
            _root = Path.GetFullPath(Path.Combine(environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads"));
        }

        public bool Enabled { get; }

        /// <summary>Call after a file was saved under wwwroot/uploads.</summary>
        public async Task KeepAsync(string filePath)
        {
            if (!Enabled || NameOf(filePath) is not { } name) return;
            var data = await File.ReadAllBytesAsync(filePath);
            await using var db = await OpenAsync();
            await db.ExecuteAsync(
                @"INSERT INTO storedfiles (path, data) VALUES (@name, @data)
                  ON CONFLICT (path) DO UPDATE SET data = EXCLUDED.data, savedat = now()", new { name, data });
        }

        /// <summary>Call after a file under wwwroot/uploads was deleted.</summary>
        public async Task ForgetAsync(string filePath)
        {
            if (!Enabled || NameOf(filePath) is not { } name) return;
            await using var db = await OpenAsync();
            await db.ExecuteAsync("DELETE FROM storedfiles WHERE path = @name", new { name });
        }

        /// <summary>Puts a kept file back on disk when it is asked for (path after /uploads/) and has gone.</summary>
        public async Task RestoreAsync(string requestPath)
        {
            var name = requestPath.Trim('/');
            if (!SafeName().IsMatch(name)) return;
            var target = Path.GetFullPath(Path.Combine(_root, name));
            if (!target.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.Ordinal) || File.Exists(target)) return;

            await using var db = await OpenAsync();
            var data = await db.ExecuteScalarAsync<byte[]?>("SELECT data FROM storedfiles WHERE path = @name", new { name });
            if (data == null) return;

            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            var part = $"{target}.{Guid.NewGuid():N}.part";
            await File.WriteAllBytesAsync(part, data);
            File.Move(part, target, overwrite: true);
        }

        private string? NameOf(string filePath)
        {
            var full = Path.GetFullPath(filePath);
            if (!full.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.Ordinal)) return null;
            return full[(_root.Length + 1)..].Replace(Path.DirectorySeparatorChar, '/');
        }

        private async Task<NpgsqlConnection> OpenAsync()
        {
            var db = new NpgsqlConnection(_database);
            await db.OpenAsync();
            if (!_ready)
            {
                await db.ExecuteAsync("CREATE TABLE IF NOT EXISTS storedfiles (path text PRIMARY KEY, data bytea NOT NULL, savedat timestamptz NOT NULL DEFAULT now())");
                _ready = true;
            }
            return db;
        }

        /// <summary>Folders and names as the upload code makes them: letters, digits, dot, dash, underscore.</summary>
        [GeneratedRegex(@"^([A-Za-z0-9][A-Za-z0-9._-]*/)*[A-Za-z0-9][A-Za-z0-9._-]*$")]
        private static partial Regex SafeName();
    }

    /// <summary>
    /// Keeps the keys that lock saved payment keys in the database instead of on disk (Storage:Database),
    /// themselves locked with DataProtection:Secret, so a copy of the database alone cannot open them.
    /// </summary>
    public sealed class DatabaseKeyRing : IXmlRepository
    {
        private readonly string _database;
        private readonly byte[] _key;

        public DatabaseKeyRing(string database, string secret)
        {
            if (secret.Length < 32)
                throw new InvalidOperationException("Set DataProtection__Secret to a private random value of at least 32 characters.");
            _database = database;
            _key = SHA256.HashData(Encoding.UTF8.GetBytes(secret));
        }

        public IReadOnlyCollection<XElement> GetAllElements()
        {
            using var db = Open();
            return db.Query<byte[]>("SELECT xml FROM dataprotectionkeys ORDER BY name")
                     .Select(sealedXml => XElement.Parse(Encoding.UTF8.GetString(Unseal(sealedXml))))
                     .ToList();
        }

        public void StoreElement(XElement element, string friendlyName)
        {
            using var db = Open();
            db.Execute(
                @"INSERT INTO dataprotectionkeys (name, xml) VALUES (@friendlyName, @xml)
                  ON CONFLICT (name) DO UPDATE SET xml = EXCLUDED.xml",
                new { friendlyName, xml = Seal(Encoding.UTF8.GetBytes(element.ToString(SaveOptions.DisableFormatting))) });
        }

        private NpgsqlConnection Open()
        {
            var db = new NpgsqlConnection(_database);
            db.Open();
            db.Execute("CREATE TABLE IF NOT EXISTS dataprotectionkeys (name text PRIMARY KEY, xml bytea NOT NULL, savedat timestamptz NOT NULL DEFAULT now())");
            return db;
        }

        // nonce (12) + tag (16) + cipher text
        private byte[] Seal(byte[] plain)
        {
            var result = new byte[28 + plain.Length];
            RandomNumberGenerator.Fill(result.AsSpan(0, 12));
            using var aes = new AesGcm(_key, 16);
            aes.Encrypt(result.AsSpan(0, 12), plain, result.AsSpan(28), result.AsSpan(12, 16));
            return result;
        }

        private byte[] Unseal(byte[] sealedData)
        {
            var plain = new byte[sealedData.Length - 28];
            using var aes = new AesGcm(_key, 16);
            aes.Decrypt(sealedData.AsSpan(0, 12), sealedData.AsSpan(28), sealedData.AsSpan(12, 16), plain);
            return plain;
        }
    }
}
