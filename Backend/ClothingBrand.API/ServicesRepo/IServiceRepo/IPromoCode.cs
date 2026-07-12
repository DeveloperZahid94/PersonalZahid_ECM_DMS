using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IPromoCode
    {
        Task<IEnumerable<PromoCodeDto>> GetByProductIdAsync(Guid productId);

        /// <summary>
        /// Public: active, in-window promo codes for a product (honours the
        /// EnablePromoCodes feature flag). Used to show a promo badge to
        /// customers only when a usable code actually exists.
        /// </summary>
        Task<IEnumerable<PromoCodeDto>> GetActiveByProductIdAsync(Guid productId);

        Task<PromoCodeDto?> CreateAsync(PromoCodeSaveDto dto);
        Task<bool> UpdateAsync(Guid id, PromoCodeSaveDto dto);
        Task<bool> DeleteAsync(Guid id);

        /// <summary>
        /// Validates a code against a snapshot of the cart and returns the
        /// computed discount. This is the single source of truth for whether a
        /// code is valid and how much it saves — the frontend's price summary
        /// reflects this and the checkout endpoint MUST re-call this with the
        /// final cart before writing the order.
        /// </summary>
        Task<ApplyPromoCodeResponseDto> ApplyCodeAsync(ApplyPromoCodeRequestDto request);
    }
}
