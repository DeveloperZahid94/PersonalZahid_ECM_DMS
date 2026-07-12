using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Hubs;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// REST endpoints for the in-app chat. Messages are persisted here; the corresponding
    /// SignalR broadcast happens in the same call so a client never has to wait for the
    /// hub to round-trip its own message back.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ChatController : ApiControllerBase
    {
        private readonly IChat _chat;
        private readonly IHubContext<ChatHub> _hub;
        private readonly ILogger<ChatController> _logger;

        public ChatController(IChat chat, IHubContext<ChatHub> hub, ILogger<ChatController> logger)
        {
            _chat = chat;
            _hub = hub;
            _logger = logger;
        }

        // ----- Admin endpoints -----

        /// <summary>Admin inbox: list every conversation ordered by recency.</summary>
        [HttpGet("conversations")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> ListConversations([FromQuery] int page = 1, [FromQuery] int pageSize = 50)
        {
            try
            {
                var conversations = await _chat.GetAllConversationsAsync(page, pageSize);
                var totalUnread = await _chat.GetTotalUnreadAdminCountAsync();
                return Ok(new { success = true, data = conversations, totalUnread });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error listing chat conversations");
                return await LogErrorAndReturn(ex, "Error listing conversations");
            }
        }

        // ----- Customer / guest endpoints -----
        // These are anonymous so guests can use them; identity comes from the body.

        /// <summary>Create-or-fetch the active conversation for a user or guest.</summary>
        [HttpPost("conversations/start")]
        public async Task<IActionResult> StartConversation([FromBody] StartChatConversationDto dto)
        {
            try
            {
                if (dto.UserId == null && string.IsNullOrWhiteSpace(dto.GuestToken))
                    return BadRequest(new { success = false, message = "Either userId or guestToken is required." });

                var conv = await _chat.StartOrGetConversationAsync(dto);
                var messages = await _chat.GetMessagesAsync(conv.Id);

                // Tell admins about the conversation so the inbox row updates immediately
                // (even before the first message — useful for "<Name> is here" affordances).
                await _hub.Clients.Group(ChatHub.AdminGroup).SendAsync("ConversationUpdated", conv);

                return Ok(new
                {
                    success = true,
                    data = new ChatConversationWithMessagesDto { Conversation = conv, Messages = messages }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error starting chat conversation");
                return await LogErrorAndReturn(ex, "Error starting conversation");
            }
        }

        /// <summary>Fetch message history. Admin OR conversation-owner only.</summary>
        [HttpGet("conversations/{conversationId:guid}/messages")]
        public async Task<IActionResult> GetMessages(
            Guid conversationId,
            [FromQuery] Guid? userId,
            [FromQuery] string? guestToken)
        {
            try
            {
                if (!await IsCallerAuthorizedAsync(conversationId, userId, guestToken))
                    return Forbid();

                var messages = await _chat.GetMessagesAsync(conversationId);
                return Ok(new { success = true, data = messages });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching chat messages for {ConvId}", conversationId);
                return await LogErrorAndReturn(ex, "Error fetching messages");
            }
        }

        /// <summary>
        /// Send a message. Sender role is decided by CONVERSATION OWNERSHIP, not by the
        /// X-User-Role header — so an admin browsing the storefront and using the
        /// customer chat widget still has their messages saved as 'customer' (because
        /// they own that particular conversation), while messages sent into someone
        /// else's conversation by a holder of admin credentials are saved as 'admin'.
        /// </summary>
        [HttpPost("conversations/{conversationId:guid}/messages")]
        public async Task<IActionResult> SendMessage(
            Guid conversationId,
            [FromBody] SendChatMessageDto body,
            [FromQuery] Guid? userId,
            [FromQuery] string? guestToken)
        {
            try
            {
                if (body == null || string.IsNullOrWhiteSpace(body.Content))
                    return BadRequest(new { success = false, message = "Message content is required." });

                var headerRole = Request.Headers["X-User-Role"].FirstOrDefault();
                var headerUserId = Request.Headers["X-User-Id"].FirstOrDefault();
                bool isAdminHeader = string.Equals(headerRole, "Admin", StringComparison.OrdinalIgnoreCase);

                // Resolve caller's user id — prefer the explicit query param the customer
                // widget sends, fall back to the X-User-Id auth header.
                Guid? callerUserId = userId;
                if (callerUserId == null && Guid.TryParse(headerUserId, out var parsedHeaderId))
                    callerUserId = parsedHeaderId;

                // The owner of the conversation is, by definition, the customer side —
                // regardless of their global app role.
                bool ownsConversation = await _chat.IsConversationOwnedByAsync(conversationId, callerUserId, guestToken);

                Guid? senderId;
                string senderRole;
                string? senderName = null;

                if (ownsConversation)
                {
                    senderRole = "customer";
                    senderId = callerUserId;
                    // Leave senderName null; UI falls back to the conversation's DisplayName.
                }
                else if (isAdminHeader && Guid.TryParse(headerUserId, out var adminId))
                {
                    senderRole = "admin";
                    senderId = adminId;
                    senderName = "Support";
                }
                else
                {
                    return Forbid();
                }

                var message = await _chat.AppendMessageAsync(conversationId, senderRole, senderId, senderName, body.Content.Trim());

                // Broadcast to everyone in the conversation room (admins viewing + the other party).
                await _hub.Clients.Group(ChatHub.ConversationGroup(conversationId))
                    .SendAsync("MessageReceived", message);

                // Always notify the admins group so the inbox list stays in sync even when
                // a particular admin hasn't joined this conversation room.
                var convDto = await _chat.GetConversationByIdAsync(conversationId);
                if (convDto != null)
                    await _hub.Clients.Group(ChatHub.AdminGroup).SendAsync("ConversationUpdated", convDto);

                return Ok(new { success = true, data = message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error sending chat message in {ConvId}", conversationId);
                return await LogErrorAndReturn(ex, "Error sending message");
            }
        }

        /// <summary>
        /// Mark all messages from the other party as read. Reader role is determined by
        /// conversation ownership (same logic as SendMessage) so the correct unread
        /// counter is reset.
        /// </summary>
        [HttpPost("conversations/{conversationId:guid}/mark-read")]
        public async Task<IActionResult> MarkRead(
            Guid conversationId,
            [FromQuery] Guid? userId,
            [FromQuery] string? guestToken)
        {
            try
            {
                var headerRole = Request.Headers["X-User-Role"].FirstOrDefault();
                var headerUserId = Request.Headers["X-User-Id"].FirstOrDefault();
                bool isAdminHeader = string.Equals(headerRole, "Admin", StringComparison.OrdinalIgnoreCase);

                Guid? callerUserId = userId;
                if (callerUserId == null && Guid.TryParse(headerUserId, out var parsedHeaderId))
                    callerUserId = parsedHeaderId;

                bool ownsConversation = await _chat.IsConversationOwnedByAsync(conversationId, callerUserId, guestToken);

                string readerRole;
                bool readerIsAdmin;
                if (ownsConversation)
                {
                    readerRole = "customer";
                    readerIsAdmin = false;
                }
                else if (isAdminHeader)
                {
                    readerRole = "admin";
                    readerIsAdmin = true;
                }
                else
                {
                    return Forbid();
                }

                await _chat.MarkAsReadAsync(conversationId, readerRole);

                // Broadcast read receipt so the other party's "(1 unread)" indicators clear.
                await _hub.Clients.Group(ChatHub.ConversationGroup(conversationId))
                    .SendAsync("MessagesRead", new { conversationId, readerRole });

                // If admin read, the inbox unread badge should drop too.
                if (readerIsAdmin)
                {
                    var convDto = await _chat.GetConversationByIdAsync(conversationId);
                    if (convDto != null)
                        await _hub.Clients.Group(ChatHub.AdminGroup).SendAsync("ConversationUpdated", convDto);
                }

                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking chat as read for {ConvId}", conversationId);
                return await LogErrorAndReturn(ex, "Error marking as read");
            }
        }

        /// <summary>
        /// Admin-only: hard-delete a conversation and all its messages. Broadcasts a
        /// ConversationDeleted event so other admin inboxes drop the row and any open
        /// customer widget for that conversation resets cleanly.
        /// </summary>
        [HttpDelete("conversations/{conversationId:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteConversation(Guid conversationId)
        {
            try
            {
                var deleted = await _chat.DeleteConversationAsync(conversationId);
                if (!deleted)
                    return NotFound(new { success = false, message = "Conversation not found." });

                // Notify everyone watching this conversation room AND the admin inbox.
                await _hub.Clients.Group(ChatHub.ConversationGroup(conversationId))
                    .SendAsync("ConversationDeleted", new { conversationId });
                await _hub.Clients.Group(ChatHub.AdminGroup)
                    .SendAsync("ConversationDeleted", new { conversationId });

                _logger.LogInformation("Admin deleted chat conversation {ConvId}", conversationId);
                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting chat conversation {ConvId}", conversationId);
                return await LogErrorAndReturn(ex, "Error deleting conversation");
            }
        }

        /// <summary>
        /// Returns true when the caller is either an admin or owns the conversation.
        /// </summary>
        private async Task<bool> IsCallerAuthorizedAsync(Guid conversationId, Guid? userId, string? guestToken)
        {
            var headerRole = Request.Headers["X-User-Role"].FirstOrDefault();
            if (string.Equals(headerRole, "Admin", StringComparison.OrdinalIgnoreCase))
                return true;

            return await _chat.IsConversationOwnedByAsync(conversationId, userId, guestToken);
        }
    }
}
