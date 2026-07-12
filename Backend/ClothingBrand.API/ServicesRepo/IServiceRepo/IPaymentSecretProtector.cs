namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// Symmetric encrypt/decrypt for payment-gateway credentials stored in the DB.
    /// Backed by ASP.NET Core Data Protection; keys live under
    /// %LOCALAPPDATA%/ASP.NET/DataProtection-Keys on dev and the configured
    /// path in production (file system, Azure Key Vault, etc.).
    ///
    /// Use a single instance per "purpose" so rotation doesn't break older rows
    /// — IDataProtectionProvider chains active+revoked keys transparently.
    /// </summary>
    public interface IPaymentSecretProtector
    {
        /// <summary>Encrypt a plaintext secret for storage.</summary>
        string Protect(string plaintext);

        /// <summary>Decrypt a previously protected payload. Throws on tamper/wrong key.</summary>
        string Unprotect(string protectedPayload);
    }
}
