using ClothingBrand.API.Middleware;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.SignalR;

namespace ClothingBrand.API.Hubs
{
    /// <summary>
    /// SignalR hub for the in-app chat.
    ///
    /// Signed-in users are known by their token, which browsers send here as ?access_token=
    /// because a WebSocket cannot carry headers. Visitors send the 'guestToken' of their browser.
    ///
    /// Groups:
    ///   - conv:{id}  — both parties of a conversation. The controller broadcasts new
    ///                  messages and read-receipts to this group.
    ///   - admins     — every connected admin. Receives a "ConversationUpdated" event
    ///                  on every customer message so the inbox list updates live even
    ///                  for conversations not currently open.
    /// </summary>
    public class ChatHub : Hub
    {
        public const string AdminGroup = "admins";
        public static string ConversationGroup(Guid conversationId) => $"conv:{conversationId}";

        private readonly IChat _chatRepo;
        private readonly ILogger<ChatHub> _logger;

        public ChatHub(IChat chatRepo, ILogger<ChatHub> logger)
        {
            _chatRepo = chatRepo;
            _logger = logger;
        }

        public override async Task OnConnectedAsync()
        {
            var (userId, userRole, guestToken) = ReadIdentity();

            if (string.Equals(userRole, "Admin", StringComparison.OrdinalIgnoreCase))
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, AdminGroup);
                _logger.LogInformation("ChatHub: admin {UserId} connected on {ConnId}", userId, Context.ConnectionId);
            }
            else
            {
                _logger.LogInformation(
                    "ChatHub: customer connected on {ConnId} (userId={UserId}, guestToken={GuestToken})",
                    Context.ConnectionId, userId, MaskToken(guestToken));
            }

            await base.OnConnectedAsync();
        }

        /// <summary>
        /// Client calls this after a conversation has been created/loaded to subscribe
        /// to live updates for it. Authorization: the caller must either be an admin or
        /// the owner of the conversation.
        /// </summary>
        public async Task JoinConversation(Guid conversationId)
        {
            var (userId, userRole, guestToken) = ReadIdentity();
            var isAdmin = string.Equals(userRole, "Admin", StringComparison.OrdinalIgnoreCase);

            if (!isAdmin)
            {
                var owns = await _chatRepo.IsConversationOwnedByAsync(conversationId, userId, guestToken);
                if (!owns)
                {
                    _logger.LogWarning(
                        "ChatHub.JoinConversation denied: conv={ConvId} userId={UserId} guestToken={GuestToken}",
                        conversationId, userId, MaskToken(guestToken));
                    throw new HubException("You don't have access to this conversation.");
                }
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, ConversationGroup(conversationId));
        }

        public async Task LeaveConversation(Guid conversationId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, ConversationGroup(conversationId));
        }

        /// <summary>
        /// Who connected, as checked by IdentityMiddleware when the connection was opened.
        /// </summary>
        private (Guid? userId, string? role, string? guestToken) ReadIdentity()
        {
            var request = Context.GetHttpContext()?.Request;
            if (request == null) return (null, null, null);

            string? guestToken = request.Query["guestToken"];
            return (request.CallerId(), request.Headers[IdentityMiddleware.RoleHeader], string.IsNullOrWhiteSpace(guestToken) ? null : guestToken);
        }

        private static string? MaskToken(string? token)
        {
            if (string.IsNullOrEmpty(token)) return null;
            return token.Length <= 6 ? "***" : token.Substring(0, 6) + "…";
        }
    }
}
