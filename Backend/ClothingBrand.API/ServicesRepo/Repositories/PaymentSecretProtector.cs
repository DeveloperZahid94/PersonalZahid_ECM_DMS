using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.DataProtection;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Default IPaymentSecretProtector implementation, backed by Data Protection.
    /// The "purpose" string scopes encryption to this concern — Data Protection
    /// derives a separate subkey for it, so accidentally cross-using protectors
    /// for other purposes won't decrypt these payloads.
    /// </summary>
    public class PaymentSecretProtector : IPaymentSecretProtector
    {
        private const string Purpose = "ClothingBrand.PaymentGateway.Secret.v1";
        private readonly IDataProtector _protector;

        public PaymentSecretProtector(IDataProtectionProvider provider)
        {
            _protector = provider.CreateProtector(Purpose);
        }

        public string Protect(string plaintext) => _protector.Protect(plaintext);

        public string Unprotect(string protectedPayload) => _protector.Unprotect(protectedPayload);
    }
}
