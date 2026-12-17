using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>Order updates by WhatsApp and SMS, to customers and to the business owner.</summary>
    public interface IMessaging
    {
        /// <summary>
        /// Queues the messages for something that happened to an order. Safe to call from anywhere
        /// after the change is saved: it never throws, sends nothing in demo mode, and the same
        /// update is sent once even when it is reported twice.
        /// </summary>
        /// <param name="reference">Set when one order can have this event more than once, such as a return.</param>
        Task QueueOrderEventAsync(Guid orderId, string orderEvent, string? reference = null);

        /// <summary>Null when the database script has not been run.</summary>
        Task<MessagingSettingsDto?> GetSettingsAsync();
        /// <returns>What is wrong with the settings, or null when they were saved.</returns>
        Task<string?> SaveSettingsAsync(MessagingSettingsSaveDto settings);

        Task<List<MessageTemplateDto>> GetTemplatesAsync();
        /// <returns>What is wrong with the message, or null when it was saved.</returns>
        Task<string?> SaveTemplateAsync(MessageTemplateDto template);

        /// <summary>Sends one message now, with made-up order details.</summary>
        Task<(bool Ok, string Message)> SendTestAsync(MessageTestDto test);

        Task<MessageLogPageDto> GetLogsAsync(string? status, string? search, int page, int pageSize);
        Task<bool> SendAgainAsync(Guid id);

        /// <summary>Which channels tell customers about a new order. Shown at checkout.</summary>
        Task<(bool WhatsApp, bool Sms)> GetCustomerChannelsAsync();

        /// <summary>Sends what is due. Called by the background service.</summary>
        /// <returns>False when the database script has not been run.</returns>
        Task<bool> SendWaitingAsync(CancellationToken stop);
    }

    public static class OrderEvents
    {
        public const string Placed = "order_placed";
        public const string Confirmed = "order_confirmed";
        public const string Shipped = "order_shipped";
        public const string OutForDelivery = "out_for_delivery";
        public const string Delivered = "order_delivered";
        public const string Cancelled = "order_cancelled";
        public const string ReturnRequested = "return_requested";

        public static string? ForStatus(string? orderStatus) => orderStatus switch
        {
            "Confirmed" => Confirmed,
            "Shipped" => Shipped,
            "Delivered" => Delivered,
            "Cancelled" => Cancelled,
            _ => null
        };
    }
}
