namespace ClothingBrand.API.DTO
{
    /// <summary>What the Super Admin sees. Keys never leave the server: only whether one is saved.</summary>
    public class MessagingSettingsDto
    {
        public bool WhatsAppEnabled { get; set; }
        public string WhatsAppProvider { get; set; } = "Meta";
        public bool SmsEnabled { get; set; }
        public string SmsProvider { get; set; } = "Msg91";
        public string OwnerNumbers { get; set; } = string.Empty;
        public string CountryCode { get; set; } = "91";
        public string? MetaPhoneNumberId { get; set; }
        public bool HasMetaAccessToken { get; set; }
        public string? TwilioAccountSid { get; set; }
        public bool HasTwilioAuthToken { get; set; }
        public string? TwilioWhatsAppFrom { get; set; }
        public string? TwilioSmsFrom { get; set; }
        public bool HasMsg91AuthKey { get; set; }
    }

    /// <summary>Keys left empty keep the saved one.</summary>
    public class MessagingSettingsSaveDto
    {
        public bool WhatsAppEnabled { get; set; }
        public string WhatsAppProvider { get; set; } = "Meta";
        public bool SmsEnabled { get; set; }
        public string SmsProvider { get; set; } = "Msg91";
        public string? OwnerNumbers { get; set; }
        public string? CountryCode { get; set; }
        public string? MetaPhoneNumberId { get; set; }
        public string? MetaAccessToken { get; set; }
        public string? TwilioAccountSid { get; set; }
        public string? TwilioAuthToken { get; set; }
        public string? TwilioWhatsAppFrom { get; set; }
        public string? TwilioSmsFrom { get; set; }
        public string? Msg91AuthKey { get; set; }
    }

    public class MessageTemplateDto
    {
        public string Event { get; set; } = string.Empty;
        public string Audience { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
        public bool WhatsAppOn { get; set; }
        public bool SmsOn { get; set; }
        public string WhatsAppTemplate { get; set; } = string.Empty;
        public string WhatsAppLanguage { get; set; } = "en";
        public string SmsTemplateId { get; set; } = string.Empty;
    }

    public class MessageTestDto
    {
        public string Channel { get; set; } = string.Empty;
        public string Event { get; set; } = string.Empty;
        public string Audience { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
    }

    public class MessageLogDto
    {
        public Guid Id { get; set; }
        public string? OrderNumber { get; set; }
        public string Event { get; set; } = string.Empty;
        public string Audience { get; set; } = string.Empty;
        public string Channel { get; set; } = string.Empty;
        public string Recipient { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? Provider { get; set; }
        public string? Error { get; set; }
        public int Attempts { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? SentAt { get; set; }
    }

    public class MessageLogPageDto
    {
        public List<MessageLogDto> Items { get; set; } = new();
        public int Total { get; set; }
        public int Sent24h { get; set; }
        public int Failed24h { get; set; }
        public int Waiting { get; set; }
    }
}
