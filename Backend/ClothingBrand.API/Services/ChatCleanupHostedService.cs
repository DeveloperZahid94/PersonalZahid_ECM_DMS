using ClothingBrand.API.Hubs;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.SignalR;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// Background service that periodically purges chat conversations whose last activity
    /// is older than the configured retention window (BrandSettings.ChatRetentionHours).
    /// Tick interval is fixed at 15 minutes; the actual cutoff is read fresh each tick so
    /// changes to the setting take effect quickly without a restart.
    /// </summary>
    public class ChatCleanupHostedService : BackgroundService
    {
        private static readonly TimeSpan TickInterval = TimeSpan.FromMinutes(15);

        private readonly IServiceProvider _services;
        private readonly ILogger<ChatCleanupHostedService> _logger;

        public ChatCleanupHostedService(IServiceProvider services, ILogger<ChatCleanupHostedService> logger)
        {
            _services = services;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("ChatCleanupHostedService started; tick interval = {Interval}", TickInterval);

            // Brief initial delay so the app is fully up before the first sweep.
            try { await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken); }
            catch (OperationCanceledException) { return; }

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await RunSweepAsync(stoppingToken);
                }
                catch (OperationCanceledException) { return; }
                catch (Exception ex)
                {
                    // Never crash the host because of a sweep failure — just log and retry next tick.
                    _logger.LogError(ex, "Chat cleanup sweep failed");
                }

                try { await Task.Delay(TickInterval, stoppingToken); }
                catch (OperationCanceledException) { return; }
            }
        }

        private async Task RunSweepAsync(CancellationToken token)
        {
            using var scope = _services.CreateScope();
            var brand = scope.ServiceProvider.GetRequiredService<IBrandSettings>();
            var chat = scope.ServiceProvider.GetRequiredService<IChat>();
            var hub = scope.ServiceProvider.GetRequiredService<IHubContext<ChatHub>>();

            // Read the retention window fresh each tick.
            var settings = await brand.GetBrandSettingsAsync();
            var retentionHours = settings?.ChatRetentionHours ?? 24;

            if (retentionHours <= 0)
            {
                _logger.LogDebug("Chat retention disabled (hours={Hours}); skipping sweep", retentionHours);
                return;
            }

            var deletedIds = await chat.PurgeStaleConversationsAsync(retentionHours);
            if (deletedIds.Count == 0) return;

            // Broadcast so any open admin inboxes and customer widgets drop / reset the
            // affected conversations live.
            foreach (var id in deletedIds)
            {
                if (token.IsCancellationRequested) return;

                await hub.Clients.Group(ChatHub.ConversationGroup(id))
                    .SendAsync("ConversationDeleted", new { conversationId = id }, token);
            }

            await hub.Clients.Group(ChatHub.AdminGroup)
                .SendAsync("ConversationsDeleted", new { conversationIds = deletedIds }, token);
        }
    }
}
