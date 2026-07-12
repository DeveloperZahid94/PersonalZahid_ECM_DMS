namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// Resolves an <see cref="IPaymentProvider"/> implementation by provider id
    /// (e.g. "razorpay"). Returns null when no implementation is registered for
    /// that id, so callers can return a clean 400 instead of crashing.
    /// </summary>
    public interface IPaymentProviderFactory
    {
        IPaymentProvider? GetByProviderId(string providerId);
    }
}
