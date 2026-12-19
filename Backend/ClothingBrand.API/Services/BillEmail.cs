using System.Globalization;
using System.Net;
using System.Text;
using ClothingBrand.API.DTO;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// The bill of an order as an email: the same facts as the printed bill (shared/bill/bill-html.ts),
    /// laid out with tables and inline styles, which is what email apps (Gmail, Outlook) display reliably.
    /// </summary>
    public static class BillEmail
    {
        private static readonly CultureInfo India = CultureInfo.GetCultureInfo("en-IN");
        private static readonly TimeZoneInfo Ist = FindIst();

        public static string Subject(OrderBillDto b) => $"Your bill INV-{b.OrderNumber} from {b.Seller.Name}";

        public static string Html(OrderBillDto b)
        {
            static string E(string? s) => WebUtility.HtmlEncode(s ?? "");
            var s = b.Seller;
            var taxInvoice = !string.IsNullOrWhiteSpace(s.Gstin);
            var taxable = b.Items.Sum(i => i.TaxableAmount);
            var accent = "#8a1538";

            var rows = new StringBuilder();
            foreach (var i in b.Items)
            {
                rows.Append($"""
                    <tr>
                      <td style="padding:8px 6px;border-bottom:1px solid #eee;">{E(i.ProductName)}{(string.IsNullOrEmpty(i.Size) ? "" : $"<br><span style=\"color:#777;font-size:12px;\">{E(i.Size)}</span>")}</td>
                      <td style="padding:8px 6px;border-bottom:1px solid #eee;text-align:right;">{i.Quantity}</td>
                      <td style="padding:8px 6px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;">{Rs(i.UnitPrice)}</td>
                      <td style="padding:8px 6px;border-bottom:1px solid #eee;text-align:right;">{(i.TaxRate > 0 ? i.TaxRate.ToString("0.##", India) + "%" : "—")}</td>
                      <td style="padding:8px 6px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;">{Rs(i.TaxableAmount + i.TaxAmount)}</td>
                    </tr>
                    """);
            }

            var totals = new List<(string, string)> { (taxInvoice ? "Taxable value" : "Subtotal", Rs(taxable)) };
            if (b.Cgst > 0) { totals.Add(("CGST", Rs(b.Cgst))); totals.Add(("SGST", Rs(b.Sgst))); }
            if (b.Igst > 0) totals.Add(("IGST", Rs(b.Igst)));
            if (b.Cgst == 0 && b.Igst == 0 && b.Tax > 0) totals.Add(("GST", Rs(b.Tax)));
            if (b.ShippingCost > 0) totals.Add(("Delivery", Rs(b.ShippingCost)));
            if (b.Discount > 0) totals.Add(("Discount", "− " + Rs(b.Discount)));
            var totalRows = string.Concat(totals.Select(t =>
                $"<tr><td style=\"padding:4px 6px;color:#555;\">{t.Item1}</td><td style=\"padding:4px 6px;text-align:right;white-space:nowrap;\">{t.Item2}</td></tr>"));

            var sellerLines = new[] { s.Address, s.Phone is { Length: > 0 } p ? "Phone " + p : null, s.Email,
                    taxInvoice ? "GSTIN " + s.Gstin : null, s.State is { Length: > 0 } st ? "State: " + st : null }
                .Where(x => !string.IsNullOrWhiteSpace(x)).Select(E);
            var change = b.AmountReceived is decimal r && r > b.Total ? r - b.Total : 0;
            var paid = b.PaymentStatus == "Paid" ? "Paid" : b.PaymentStatus == "Pending" ? "Not paid yet" : b.PaymentStatus;
            var customer = string.IsNullOrWhiteSpace(b.CustomerName) || b.CustomerName == "Walk-in customer" ? null : b.CustomerName;
            var logo = s.LogoUrl is { } url && url.StartsWith("http", StringComparison.OrdinalIgnoreCase)
                ? $"<img src=\"{E(url)}\" alt=\"{E(s.Name)}\" style=\"max-height:48px;max-width:160px;display:block;margin-bottom:6px;\">" : "";

            return $"""
                <!DOCTYPE html>
                <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>INV-{E(b.OrderNumber)}</title></head>
                <body style="margin:0;padding:0;background:#f4f1f3;font-family:Arial,Helvetica,sans-serif;color:#1d1d1f;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1f3;padding:20px 10px;">
                <tr><td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:12px;overflow:hidden;">
                  <tr><td style="background:{accent};height:6px;font-size:0;line-height:0;">&nbsp;</td></tr>
                  <tr><td style="padding:22px 24px 10px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
                      <td style="vertical-align:top;">{logo}<div style="font-size:20px;font-weight:bold;">{E(s.Name)}</div>
                        <div style="color:#666;font-size:13px;line-height:1.5;">{string.Join("<br>", sellerLines)}</div></td>
                      <td style="vertical-align:top;text-align:right;padding-left:12px;">
                        <div style="font-size:13px;font-weight:bold;letter-spacing:1px;color:{accent};text-transform:uppercase;">{(taxInvoice ? "Tax invoice" : "Invoice")}</div>
                        <div style="font-size:15px;font-weight:bold;margin-top:4px;word-break:break-all;">INV-{E(b.OrderNumber)}</div>
                        <div style="color:#666;font-size:13px;">{E(When(b.OrderDate))}</div></td>
                    </tr></table>
                  </td></tr>
                  <tr><td style="padding:6px 24px 14px;font-size:14px;line-height:1.5;">
                    {(customer != null ? $"<div><b>Customer:</b> {E(customer)}</div>" : "")}
                    {(string.IsNullOrWhiteSpace(b.Address) ? "" : $"<div style=\"color:#555;\">{E(b.Address)}</div>")}
                    <div><b>Payment:</b> {E(PayLabel(b.PaymentMethod))}{(string.IsNullOrWhiteSpace(b.PaymentReference) ? "" : " · Ref " + E(b.PaymentReference))} · {E(paid)}</div>
                    {(b.AmountReceived is decimal got ? $"<div style=\"color:#555;\">Received {Rs(got)} · Change {Rs(change)}</div>" : "")}
                  </td></tr>
                  <tr><td style="padding:0 18px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-collapse:collapse;">
                      <tr style="background:#f7f3f5;color:#555;font-size:12px;text-transform:uppercase;">
                        <th align="left" style="padding:8px 6px;">Item</th><th align="right" style="padding:8px 6px;">Qty</th>
                        <th align="right" style="padding:8px 6px;">Rate</th><th align="right" style="padding:8px 6px;">GST</th><th align="right" style="padding:8px 6px;">Amount</th></tr>
                      {rows}
                    </table>
                  </td></tr>
                  <tr><td style="padding:12px 18px 4px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" align="right" style="font-size:14px;min-width:260px;">
                      {totalRows}
                      <tr><td style="padding:8px 6px;border-top:2px solid #1d1d1f;font-size:17px;font-weight:bold;">Total</td>
                        <td style="padding:8px 6px;border-top:2px solid #1d1d1f;font-size:17px;font-weight:bold;text-align:right;white-space:nowrap;">{Rs(b.Total)}</td></tr>
                    </table>
                  </td></tr>
                  <tr><td style="padding:6px 24px 4px;color:#555;font-size:13px;">{E(InWords(b.Total))}</td></tr>
                  {(string.IsNullOrWhiteSpace(b.Notes) ? "" : $"<tr><td style=\"padding:8px 24px 0;font-size:13px;\"><b>Note:</b> {E(b.Notes)}</td></tr>")}
                  <tr><td style="padding:22px 24px 24px;text-align:center;color:#777;font-size:13px;border-top:1px solid #eee;">
                    Thank you for shopping with us!<br>This is a computer-generated invoice{(string.IsNullOrWhiteSpace(b.SoldBy) ? "" : ", billed by " + E(b.SoldBy))}.</td></tr>
                </table>
                </td></tr></table>
                </body></html>
                """;
        }

        /// <summary>The same bill as plain text, for email apps that do not show HTML.</summary>
        public static string Text(OrderBillDto b)
        {
            var sb = new StringBuilder();
            sb.AppendLine(b.Seller.Name);
            sb.AppendLine($"Bill INV-{b.OrderNumber} · {When(b.OrderDate)}");
            sb.AppendLine();
            foreach (var i in b.Items)
                sb.AppendLine($"{i.ProductName}{(string.IsNullOrEmpty(i.Size) ? "" : $" ({i.Size})")} × {i.Quantity}: {Rs(i.TaxableAmount + i.TaxAmount)}");
            sb.AppendLine();
            if (b.Discount > 0) sb.AppendLine($"Discount: − {Rs(b.Discount)}");
            sb.AppendLine($"Total: {Rs(b.Total)} ({InWords(b.Total)})");
            sb.AppendLine($"Payment: {PayLabel(b.PaymentMethod)} · {(b.PaymentStatus == "Paid" ? "Paid" : "Not paid yet")}");
            sb.AppendLine();
            sb.AppendLine("Thank you for shopping with us!");
            return sb.ToString();
        }

        private static string Rs(decimal amount) => "₹" + amount.ToString("#,##,##0.00", India);

        /// <summary>Order dates are kept in UTC on the hosted database; the bill shows India time, as the printed bill does.</summary>
        private static string When(DateTime utc)
        {
            var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Ist);
            return local.ToString("d MMM yyyy, h:mm tt", CultureInfo.InvariantCulture);
        }

        private static TimeZoneInfo FindIst()
        {
            foreach (var id in new[] { "Asia/Kolkata", "India Standard Time" })
                try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch (TimeZoneNotFoundException) { }
            return TimeZoneInfo.CreateCustomTimeZone("IST", TimeSpan.FromMinutes(330), "IST", "IST");
        }

        public static string PayLabel(string? method) => (method ?? "").ToLowerInvariant() switch
        {
            "cash" => "Cash",
            "upi" => "UPI",
            "card" => "Card",
            "bank" => "Bank transfer",
            "paylater" => "Pay later",
            "cod" or "cashondelivery" => "Cash on delivery",
            "" => "—",
            _ => method!
        };

        /// <summary>1475.50 → "One thousand four hundred seventy-five rupees and fifty paise only" (lakh and crore).</summary>
        public static string InWords(decimal amount)
        {
            string[] ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
                "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
            string[] tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
            string Two(long n) => n < 20 ? ones[n] : tens[n / 10] + (n % 10 > 0 ? "-" + ones[n % 10] : "");
            string Three(long n) => (n >= 100 ? ones[n / 100] + " hundred" + (n % 100 > 0 ? " " : "") : "") + (n % 100 > 0 ? Two(n % 100) : "");
            string Words(long n)
            {
                if (n == 0) return "zero";
                var parts = new List<string>();
                var crore = n / 1_00_00_000; n %= 1_00_00_000;
                var lakh = n / 1_00_000; n %= 1_00_000;
                var thousand = n / 1000; n %= 1000;
                if (crore > 0) parts.Add(Words(crore) + " crore");
                if (lakh > 0) parts.Add(Two(lakh) + " lakh");
                if (thousand > 0) parts.Add(Two(thousand) + " thousand");
                if (n > 0) parts.Add(Three(n));
                return string.Join(" ", parts);
            }
            var paiseTotal = (long)Math.Round(amount * 100, MidpointRounding.AwayFromZero);
            var rupees = paiseTotal / 100;
            var paise = paiseTotal % 100;
            var text = $"{Words(rupees)} rupee{(rupees == 1 ? "" : "s")}" + (paise > 0 ? $" and {Two(paise)} paise" : "") + " only";
            return char.ToUpperInvariant(text[0]) + text[1..];
        }
    }
}
