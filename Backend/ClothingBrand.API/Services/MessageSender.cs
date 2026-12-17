using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ClothingBrand.API.Services
{
    /// <summary>Readable keys of the providers in use. Lives only while a message is being sent.</summary>
    public sealed record MessageKeys(
        string? MetaPhoneNumberId, string? MetaAccessToken,
        string? TwilioAccountSid, string? TwilioAuthToken, string? TwilioWhatsAppFrom, string? TwilioSmsFrom,
        string? Msg91AuthKey);

    /// <param name="Recipient">Digits only, with the country code: 919876543210.</param>
    /// <param name="Values">The values of the template's blanks, in order.</param>
    public sealed record OutgoingMessage(string Recipient, string Text, IReadOnlyList<string> Values, string TemplateId, string Language);

    /// <param name="TryLater">The provider was busy or unreachable, so the same message may work later.</param>
    public sealed record SendResult(bool Ok, string? MessageId = null, string? Error = null, bool TryLater = false);

    /// <summary>Talks to the message providers. Each one is a single HTTP call.</summary>
    public partial class MessageSender
    {
        // India's DLT rules allow 30 characters in each blank of an SMS template.
        private const int DltValueLength = 30;

        private readonly HttpClient _http;
        private readonly IConfiguration _configuration;
        private readonly ILogger<MessageSender> _logger;

        public MessageSender(HttpClient http, IConfiguration configuration, ILogger<MessageSender> logger)
        {
            _http = http;
            _configuration = configuration;
            _logger = logger;
        }

        public Task<SendResult> SendAsync(string channel, string provider, MessageKeys keys, OutgoingMessage message, CancellationToken stop = default)
            => (channel, provider) switch
            {
                ("whatsapp", "Meta") => MetaAsync(keys, message, stop),
                ("whatsapp", "Twilio") => TwilioAsync(keys, message, whatsApp: true, stop),
                ("sms", "Twilio") => TwilioAsync(keys, message, whatsApp: false, stop),
                ("sms", "Msg91") => Msg91Async(keys, message, stop),
                _ => Task.FromResult(new SendResult(false, Error: $"{provider} cannot send {channel} messages."))
            };

        // https://developers.facebook.com/documentation/business-messaging/whatsapp
        private async Task<SendResult> MetaAsync(MessageKeys keys, OutgoingMessage m, CancellationToken stop)
        {
            if (m.TemplateId.Length == 0)
                return new SendResult(false, Error: "WhatsApp needs an approved template for this message. Add its name under Messages.");

            var url = $"{Url("MetaUrl", "https://graph.facebook.com")}/{_configuration["Messaging:MetaApiVersion"] ?? "v23.0"}/{Uri.EscapeDataString(keys.MetaPhoneNumberId ?? "")}/messages";
            var parameters = m.Values.Select(v => new { type = "text", text = OneLine(v) }).ToArray();
            var body = new
            {
                messaging_product = "whatsapp",
                to = m.Recipient,
                type = "template",
                template = new
                {
                    name = m.TemplateId,
                    language = new { code = m.Language },
                    components = parameters.Length == 0 ? Array.Empty<object>() : new object[] { new { type = "body", parameters } }
                }
            };
            using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = Json(body) };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", keys.MetaAccessToken);

            return await CallAsync("Meta", request, json =>
            {
                if (json.TryGetProperty("messages", out var sent) && sent.GetArrayLength() > 0)
                    return new SendResult(true, Text(sent[0], "id"));
                return new SendResult(false, Error: Text(json, "error", "error_data", "details") ?? Text(json, "error", "message"));
            }, stop);
        }

        // https://www.twilio.com/docs/messaging/api/message-resource
        private async Task<SendResult> TwilioAsync(MessageKeys keys, OutgoingMessage m, bool whatsApp, CancellationToken stop)
        {
            var form = new Dictionary<string, string>();
            if (whatsApp)
            {
                form["To"] = $"whatsapp:+{m.Recipient}";
                form["From"] = $"whatsapp:+{Digits(keys.TwilioWhatsAppFrom)}";
            }
            else
            {
                form["To"] = $"+{m.Recipient}";
                var from = keys.TwilioSmsFrom ?? "";
                // A messaging service, a phone number or an approved sender name.
                if (from.StartsWith("MG", StringComparison.Ordinal) && from.Length == 34) form["MessagingServiceSid"] = from;
                else form["From"] = from;
            }

            if (whatsApp && m.TemplateId.Length > 0)
            {
                form["ContentSid"] = m.TemplateId;
                form["ContentVariables"] = JsonSerializer.Serialize(m.Values.Select((v, i) => (Key: $"{i + 1}", Value: OneLine(v))).ToDictionary(x => x.Key, x => x.Value));
            }
            else
            {
                // Without a template WhatsApp only delivers this in Twilio's sandbox or within a day of the person writing to you.
                form["Body"] = m.Text;
            }

            using var request = new HttpRequestMessage(HttpMethod.Post, $"{Url("TwilioUrl", "https://api.twilio.com")}/2010-04-01/Accounts/{Uri.EscapeDataString(keys.TwilioAccountSid ?? "")}/Messages.json")
            {
                Content = new FormUrlEncodedContent(form)
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes($"{keys.TwilioAccountSid}:{keys.TwilioAuthToken}")));

            return await CallAsync("Twilio", request, json => Text(json, "sid") is { } sid
                ? new SendResult(true, sid)
                : new SendResult(false, Error: Text(json, "message")), stop);
        }

        // https://docs.msg91.com (Send SMS, v5 flow)
        private async Task<SendResult> Msg91Async(MessageKeys keys, OutgoingMessage m, CancellationToken stop)
        {
            if (m.TemplateId.Length == 0)
                return new SendResult(false, Error: "SMS in India needs a DLT-approved template. Add its MSG91 template ID under Messages.");

            var recipient = new Dictionary<string, string> { ["mobiles"] = m.Recipient };
            for (var i = 0; i < m.Values.Count; i++)
            {
                var value = OneLine(m.Values[i]);
                recipient[$"VAR{i + 1}"] = value.Length <= DltValueLength ? value : value[..(DltValueLength - 1)].TrimEnd() + ".";
            }
            using var request = new HttpRequestMessage(HttpMethod.Post, $"{Url("Msg91Url", "https://control.msg91.com")}/api/v5/flow")
            {
                Content = Json(new { template_id = m.TemplateId, short_url = "0", recipients = new[] { recipient } })
            };
            request.Headers.TryAddWithoutValidation("authkey", keys.Msg91AuthKey);

            // MSG91 can answer 200 with type "error".
            return await CallAsync("MSG91", request, json => Text(json, "type") == "success"
                ? new SendResult(true, Text(json, "message"))
                : new SendResult(false, Error: Text(json, "message")), stop);
        }

        private async Task<SendResult> CallAsync(string provider, HttpRequestMessage request, Func<JsonElement, SendResult> read, CancellationToken stop)
        {
            try
            {
                using var response = await _http.SendAsync(request, stop);
                var text = await response.Content.ReadAsStringAsync(stop);
                var busy = response.StatusCode == HttpStatusCode.TooManyRequests || (int)response.StatusCode >= 500;

                SendResult result;
                try
                {
                    using var document = JsonDocument.Parse(text);
                    result = document.RootElement.ValueKind == JsonValueKind.Object ? read(document.RootElement) : new SendResult(false);
                }
                catch (JsonException)
                {
                    result = new SendResult(false);
                }

                if (result.Ok && response.IsSuccessStatusCode) return result;
                _logger.LogWarning("{Provider} did not accept a message: {Status} {Error}", provider, (int)response.StatusCode, result.Error);
                return new SendResult(false, Error: $"{provider}: {result.Error ?? $"answered {(int)response.StatusCode} without a reason"}", TryLater: busy);
            }
            catch (Exception ex) when (ex is HttpRequestException || (ex is OperationCanceledException && !stop.IsCancellationRequested))
            {
                _logger.LogWarning(ex, "{Provider} could not be reached", provider);
                return new SendResult(false, Error: $"{provider} could not be reached.", TryLater: true);
            }
        }

        private string Url(string key, string standard) => (_configuration[$"Messaging:{key}"] ?? standard).TrimEnd('/');
        private static StringContent Json(object body) => new(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        private static string Digits(string? s) => new((s ?? "").Where(char.IsAsciiDigit).ToArray());

        /// <summary>WhatsApp refuses values with line breaks, tabs or long runs of spaces, and empty ones.</summary>
        private static string OneLine(string value)
        {
            var line = Spaces().Replace(value, " ").Trim();
            return line.Length == 0 ? "-" : line;
        }

        private static string? Text(JsonElement json, params string[] path)
        {
            foreach (var step in path)
            {
                if (json.ValueKind != JsonValueKind.Object || !json.TryGetProperty(step, out json)) return null;
            }
            return json.ValueKind switch { JsonValueKind.String => json.GetString(), JsonValueKind.Number => json.ToString(), _ => null };
        }

        [GeneratedRegex(@"\s+")]
        private static partial Regex Spaces();
    }
}
