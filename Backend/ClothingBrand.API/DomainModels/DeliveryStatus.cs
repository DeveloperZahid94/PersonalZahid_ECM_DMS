namespace ClothingBrand.API.DomainModels
{
    /// <summary>
    /// Constants for delivery status values
    /// </summary>
    public static class DeliveryStatus
    {
        public const string Assigned = "Assigned";
        public const string Accepted = "Accepted";
        public const string PickedUp = "PickedUp";
        public const string InTransit = "InTransit";
        public const string OutForDelivery = "OutForDelivery";
        public const string Delivered = "Delivered";
        public const string FailedAttempt = "FailedAttempt";
        public const string Returned = "Returned";

        public static readonly string[] AllStatuses = new[]
        {
            Assigned,
            Accepted,
            PickedUp,
            InTransit,
            OutForDelivery,
            Delivered,
            FailedAttempt,
            Returned
        };

        public static readonly string[] ActiveStatuses = new[]
        {
            Assigned,
            Accepted,
            PickedUp,
            InTransit,
            OutForDelivery
        };

        public static readonly string[] CompletedStatuses = new[]
        {
            Delivered,
            FailedAttempt,
            Returned
        };

        public static bool IsValidStatus(string status) => AllStatuses.Contains(status);

        public static bool IsActiveStatus(string status) => ActiveStatuses.Contains(status);

        public static bool IsCompletedStatus(string status) => CompletedStatuses.Contains(status);
    }

    /// <summary>
    /// Constants for delivery priority values
    /// </summary>
    public static class DeliveryPriority
    {
        public const string Low = "Low";
        public const string Normal = "Normal";
        public const string High = "High";
        public const string Urgent = "Urgent";

        public static readonly string[] AllPriorities = new[]
        {
            Low,
            Normal,
            High,
            Urgent
        };

        public static bool IsValidPriority(string priority) => AllPriorities.Contains(priority);
    }
}
