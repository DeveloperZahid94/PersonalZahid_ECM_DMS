using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.Services
{
    /// <summary>Wakes the dispatcher as soon as a message is queued, instead of at its next round.</summary>
    public class MessageSignal
    {
        private readonly SemaphoreSlim _signal = new(0, 1);

        public void Wake()
        {
            try { _signal.Release(); } catch (SemaphoreFullException) { /* Already awake. */ }
        }

        public Task WaitAsync(TimeSpan longest, CancellationToken stop) => _signal.WaitAsync(longest, stop);
    }

    /// <summary>Sends queued WhatsApp and SMS messages in the background, apart from any request.</summary>
    public class MessageDispatcher : BackgroundService
    {
        private static readonly TimeSpan Round = TimeSpan.FromSeconds(30);
        private static readonly TimeSpan WithoutTables = TimeSpan.FromMinutes(5);

        private readonly IServiceScopeFactory _scopes;
        private readonly MessageSignal _signal;
        private readonly ILogger<MessageDispatcher> _logger;

        public MessageDispatcher(IServiceScopeFactory scopes, MessageSignal signal, ILogger<MessageDispatcher> logger)
        {
            _scopes = scopes;
            _signal = signal;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stop)
        {
            while (!stop.IsCancellationRequested)
            {
                var wait = Round;
                try
                {
                    using var scope = _scopes.CreateScope();
                    if (!await scope.ServiceProvider.GetRequiredService<IMessaging>().SendWaitingAsync(stop)) wait = WithoutTables;
                }
                catch (OperationCanceledException) when (stop.IsCancellationRequested)
                {
                    return;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Sending queued messages failed; trying again shortly");
                }

                try { await _signal.WaitAsync(wait, stop); }
                catch (OperationCanceledException) { return; }
            }
        }
    }
}
