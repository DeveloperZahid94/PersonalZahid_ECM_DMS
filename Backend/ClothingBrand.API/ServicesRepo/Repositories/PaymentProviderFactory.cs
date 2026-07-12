using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Lookup over every IPaymentProvider registered with the DI container.
    /// Adding a new gateway is just "register a new IPaymentProvider in
    /// Program.cs" — this factory picks it up automatically.
    /// </summary>
    public class PaymentProviderFactory : IPaymentProviderFactory
    {
        private readonly IReadOnlyDictionary<string, IPaymentProvider> _byId;

        public PaymentProviderFactory(IEnumerable<IPaymentProvider> providers)
        {
            _byId = providers.ToDictionary(p => p.ProviderId, StringComparer.OrdinalIgnoreCase);
        }

        public IPaymentProvider? GetByProviderId(string providerId)
        {
            if (string.IsNullOrWhiteSpace(providerId)) return null;
            return _byId.TryGetValue(providerId, out var p) ? p : null;
        }
    }
}
