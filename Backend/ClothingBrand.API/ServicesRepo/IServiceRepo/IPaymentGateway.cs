using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IPaymentGateway
    {
        Task<IEnumerable<PaymentGatewayDto>> GetAllAsync();
        Task<PaymentGatewayDto?> GetByIdAsync(Guid id);
        Task<IEnumerable<EnabledGatewayDto>> GetEnabledForCheckoutAsync();
        Task<PaymentGatewayDto?> CreateAsync(PaymentGatewaySaveDto dto);
        Task<bool> UpdateAsync(Guid id, PaymentGatewaySaveDto dto);
        Task<bool> DeleteAsync(Guid id);
        Task<bool> SetDefaultAsync(Guid id);

        /// <summary>
        /// Internal-only: load a gateway by id and decrypt its secret. Used by
        /// PaymentsController to hand creds to an IPaymentProvider. Never expose
        /// the return value through the API.
        /// </summary>
        Task<(PaymentGatewayDto? Gateway, PaymentGatewayCredentials? Credentials)>
            GetWithCredentialsAsync(Guid id);
    }
}
