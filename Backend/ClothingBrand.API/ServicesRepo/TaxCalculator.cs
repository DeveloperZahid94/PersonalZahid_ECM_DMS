namespace ClothingBrand.API.ServicesRepo
{
    /// <summary>
    /// GST line-level tax calculator.
    ///
    /// Indian GST rules (simplified):
    ///   - Intra-state (shipping state == merchant state): CGST + SGST, each = rate / 2
    ///   - Inter-state (shipping state != merchant state OR merchant state unknown): IGST = full rate
    ///   - If product is non-taxable, no tax class assigned, or rate is 0: zero out everything
    ///
    /// Returned values are rounded to 2 decimals (paise precision) and the
    /// CGST + SGST sum will equal IGST for a given rate so totals are consistent.
    /// </summary>
    public static class TaxCalculator
    {
        public class TaxLineResult
        {
            public decimal TaxableAmount { get; set; }
            public decimal TaxRate { get; set; }
            public decimal CgstAmount { get; set; }
            public decimal SgstAmount { get; set; }
            public decimal IgstAmount { get; set; }
            public decimal TaxAmount { get; set; }
        }

        /// <summary>
        /// Calculate GST breakdown for one order line.
        /// </summary>
        /// <param name="unitPrice">Per-unit price (tax-exclusive — the typical e-commerce convention)</param>
        /// <param name="quantity">Line quantity</param>
        /// <param name="ratePercent">Tax class rate, e.g. 12 for "GST 12%". Pass 0 if no class assigned.</param>
        /// <param name="isTaxable">Per-product toggle. If false, zero out everything.</param>
        /// <param name="shippingState">Customer shipping state</param>
        /// <param name="merchantState">Merchant home state from BrandSettings</param>
        public static TaxLineResult Calculate(
            decimal unitPrice,
            int quantity,
            decimal ratePercent,
            bool isTaxable,
            string? shippingState,
            string? merchantState)
        {
            var taxableAmount = Math.Round(unitPrice * quantity, 2, MidpointRounding.AwayFromZero);

            if (!isTaxable || ratePercent <= 0)
            {
                return new TaxLineResult
                {
                    TaxableAmount = taxableAmount,
                    TaxRate = 0,
                    CgstAmount = 0,
                    SgstAmount = 0,
                    IgstAmount = 0,
                    TaxAmount = 0
                };
            }

            var totalTax = Math.Round(taxableAmount * ratePercent / 100m, 2, MidpointRounding.AwayFromZero);

            if (IsIntraState(shippingState, merchantState))
            {
                // Split into CGST + SGST (round CGST first, derive SGST as remainder so the sum stays exact)
                var cgst = Math.Round(totalTax / 2m, 2, MidpointRounding.AwayFromZero);
                var sgst = totalTax - cgst;
                return new TaxLineResult
                {
                    TaxableAmount = taxableAmount,
                    TaxRate = ratePercent,
                    CgstAmount = cgst,
                    SgstAmount = sgst,
                    IgstAmount = 0,
                    TaxAmount = totalTax
                };
            }

            // Inter-state — full IGST
            return new TaxLineResult
            {
                TaxableAmount = taxableAmount,
                TaxRate = ratePercent,
                CgstAmount = 0,
                SgstAmount = 0,
                IgstAmount = totalTax,
                TaxAmount = totalTax
            };
        }

        /// <summary>
        /// Intra-state if both states are non-empty and match (case-insensitive, trimmed).
        /// If merchant state is unconfigured, default to inter-state (IGST) so the merchant
        /// is forced to set MerchantState in admin Settings to get correct CGST/SGST splits.
        /// </summary>
        private static bool IsIntraState(string? shippingState, string? merchantState)
        {
            if (string.IsNullOrWhiteSpace(shippingState) || string.IsNullOrWhiteSpace(merchantState))
                return false;

            return string.Equals(
                shippingState.Trim(),
                merchantState.Trim(),
                StringComparison.OrdinalIgnoreCase);
        }
    }
}
