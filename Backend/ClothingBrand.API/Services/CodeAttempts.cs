using System.Security.Cryptography;
using Microsoft.Extensions.Caching.Memory;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// Six-digit codes sent by email, and a limit on guessing them: after five wrong tries the code
    /// is refused, even if typed correctly, until a new one is requested.
    /// </summary>
    public class CodeAttempts
    {
        private const int Most = 5;
        private readonly IMemoryCache _cache;

        public CodeAttempts(IMemoryCache cache) => _cache = cache;

        public static string NewCode() => RandomNumberGenerator.GetInt32(100000, 1000000).ToString();

        public bool Exhausted(string kind, string owner) => _cache.TryGetValue(Key(kind, owner), out Counter? c) && Volatile.Read(ref c!.Wrong) >= Most;

        public void Wrong(string kind, string owner)
        {
            var counter = _cache.GetOrCreate(Key(kind, owner), entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1);
                return new Counter();
            })!;
            Interlocked.Increment(ref counter.Wrong);
        }

        /// <summary>A new code was sent, or the right one was used.</summary>
        public void Clear(string kind, string owner) => _cache.Remove(Key(kind, owner));

        private static string Key(string kind, string owner) => $"code:{kind}:{owner.Trim().ToLowerInvariant()}";

        private sealed class Counter { public int Wrong; }
    }
}
