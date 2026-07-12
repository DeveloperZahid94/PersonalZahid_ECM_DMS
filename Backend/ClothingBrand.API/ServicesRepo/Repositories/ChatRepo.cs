using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ChatRepo : IChat
    {
        private readonly DapperContext _context;
        private readonly ILogger<ChatRepo> _logger;

        // Truncated preview shown in the admin inbox list.
        private const int PreviewLength = 80;

        public ChatRepo(DapperContext context, ILogger<ChatRepo> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<ChatConversationDto>> GetAllConversationsAsync(int page = 1, int pageSize = 50)
        {
            using var connection = _context.CreateConnection();

            // Left-join users so we can show real names for authenticated customers;
            // fall back to guestname / guestemail for anonymous chats.
            var sql = @"
                SELECT
                    c.id, c.userid, c.guesttoken, c.guestname, c.guestemail,
                    c.lastmessageat, c.lastmessagepreview,
                    c.unreadbycustomer, c.unreadbyadmin,
                    c.createdat, c.updatedat,
                    u.firstname, u.lastname, u.email
                FROM chatconversations c
                LEFT JOIN users u ON u.id = c.userid
                WHERE c.isactive = TRUE
                ORDER BY c.lastmessageat DESC NULLS LAST, c.createdat DESC
                OFFSET @Offset LIMIT @Limit";

            var rows = await connection.QueryAsync<dynamic>(sql, new
            {
                Offset = Math.Max(0, (page - 1) * pageSize),
                Limit = pageSize
            });

            return rows.Select(MapRowToConversationDto).ToList();
        }

        public async Task<ChatConversationDto?> GetConversationByIdAsync(Guid conversationId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.id, c.userid, c.guesttoken, c.guestname, c.guestemail,
                    c.lastmessageat, c.lastmessagepreview,
                    c.unreadbycustomer, c.unreadbyadmin,
                    c.createdat, c.updatedat,
                    u.firstname, u.lastname, u.email
                FROM chatconversations c
                LEFT JOIN users u ON u.id = c.userid
                WHERE c.id = @Id AND c.isactive = TRUE
                LIMIT 1";

            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { Id = conversationId });
            return row == null ? null : MapRowToConversationDto(row);
        }

        public async Task<int> GetTotalUnreadAdminCountAsync()
        {
            using var connection = _context.CreateConnection();
            return await connection.ExecuteScalarAsync<int>(
                "SELECT COALESCE(SUM(unreadbyadmin), 0) FROM chatconversations WHERE isactive = TRUE");
        }

        public async Task<ChatConversationDto?> GetActiveConversationForUserAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.id, c.userid, c.guesttoken, c.guestname, c.guestemail,
                    c.lastmessageat, c.lastmessagepreview,
                    c.unreadbycustomer, c.unreadbyadmin,
                    c.createdat, c.updatedat,
                    u.firstname, u.lastname, u.email
                FROM chatconversations c
                LEFT JOIN users u ON u.id = c.userid
                WHERE c.userid = @UserId AND c.isactive = TRUE
                LIMIT 1";

            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { UserId = userId });
            return row == null ? null : MapRowToConversationDto(row);
        }

        public async Task<ChatConversationDto?> GetActiveConversationForGuestAsync(string guestToken)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.id, c.userid, c.guesttoken, c.guestname, c.guestemail,
                    c.lastmessageat, c.lastmessagepreview,
                    c.unreadbycustomer, c.unreadbyadmin,
                    c.createdat, c.updatedat,
                    NULL::text AS firstname, NULL::text AS lastname, NULL::text AS email
                FROM chatconversations c
                WHERE c.guesttoken = @GuestToken AND c.isactive = TRUE
                LIMIT 1";

            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { GuestToken = guestToken });
            return row == null ? null : MapRowToConversationDto(row);
        }

        public async Task<ChatConversationDto> StartOrGetConversationAsync(StartChatConversationDto dto)
        {
            if (dto.UserId == null && string.IsNullOrWhiteSpace(dto.GuestToken))
                throw new ArgumentException("Either UserId or GuestToken is required.");

            // Look for an existing active conversation first; partial unique indexes ensure
            // at most one active row per identity.
            var existing = dto.UserId != null
                ? await GetActiveConversationForUserAsync(dto.UserId.Value)
                : await GetActiveConversationForGuestAsync(dto.GuestToken!);

            if (existing != null)
            {
                // For guests, allow updating their self-reported name/email on re-entry
                // so the admin inbox picks up the most recent identity hint.
                if (dto.UserId == null && (
                    !string.IsNullOrWhiteSpace(dto.GuestName) ||
                    !string.IsNullOrWhiteSpace(dto.GuestEmail)))
                {
                    using var conn = _context.CreateConnection();
                    await conn.ExecuteAsync(@"
                        UPDATE chatconversations
                        SET guestname = COALESCE(NULLIF(@GuestName, ''), guestname),
                            guestemail = COALESCE(NULLIF(@GuestEmail, ''), guestemail),
                            updatedat = CURRENT_TIMESTAMP
                        WHERE id = @Id",
                        new { Id = existing.Id, dto.GuestName, dto.GuestEmail });

                    return (await GetConversationByIdAsync(existing.Id))!;
                }

                return existing;
            }

            using var connection = _context.CreateConnection();

            var newId = await connection.ExecuteScalarAsync<Guid>(@"
                INSERT INTO chatconversations
                    (userid, guesttoken, guestname, guestemail, isactive, createdat, updatedat)
                VALUES
                    (@UserId, @GuestToken, NULLIF(@GuestName, ''), NULLIF(@GuestEmail, ''),
                     TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING id",
                new { dto.UserId, dto.GuestToken, dto.GuestName, dto.GuestEmail });

            return (await GetConversationByIdAsync(newId))!;
        }

        public async Task<List<ChatMessageDto>> GetMessagesAsync(Guid conversationId, int limit = 200)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT id, conversationid, senderrole, senderid, sendername, content, isread, createdat
                FROM chatmessages
                WHERE conversationid = @ConversationId
                ORDER BY createdat ASC
                LIMIT @Limit";

            var rows = await connection.QueryAsync<dynamic>(sql, new { ConversationId = conversationId, Limit = limit });

            return rows.Select(r => new ChatMessageDto
            {
                Id = r.id,
                ConversationId = r.conversationid,
                SenderRole = r.senderrole,
                SenderId = r.senderid,
                SenderName = r.sendername,
                Content = r.content,
                IsRead = r.isread,
                CreatedAt = r.createdat
            }).ToList();
        }

        public async Task<ChatMessageDto> AppendMessageAsync(
            Guid conversationId, string senderRole, Guid? senderId, string? senderName, string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                throw new ArgumentException("Message content is required.");

            senderRole = senderRole.ToLowerInvariant();
            if (senderRole != "customer" && senderRole != "admin")
                throw new ArgumentException("senderRole must be 'customer' or 'admin'.");

            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();

            try
            {
                var newId = await connection.ExecuteScalarAsync<Guid>(@"
                    INSERT INTO chatmessages
                        (conversationid, senderrole, senderid, sendername, content, isread, createdat)
                    VALUES
                        (@ConversationId, @SenderRole, @SenderId, @SenderName, @Content, FALSE, CURRENT_TIMESTAMP)
                    RETURNING id",
                    new { ConversationId = conversationId, SenderRole = senderRole, SenderId = senderId, SenderName = senderName, Content = content },
                    tx);

                // Update conversation rollups: bump preview, lastmessageat, and increment
                // the unread counter for the OTHER party.
                var preview = content.Length > PreviewLength ? content.Substring(0, PreviewLength) + "…" : content;

                if (senderRole == "customer")
                {
                    await connection.ExecuteAsync(@"
                        UPDATE chatconversations SET
                            lastmessageat = CURRENT_TIMESTAMP,
                            lastmessagepreview = @Preview,
                            unreadbyadmin = unreadbyadmin + 1,
                            updatedat = CURRENT_TIMESTAMP
                        WHERE id = @Id",
                        new { Id = conversationId, Preview = preview }, tx);
                }
                else // admin
                {
                    await connection.ExecuteAsync(@"
                        UPDATE chatconversations SET
                            lastmessageat = CURRENT_TIMESTAMP,
                            lastmessagepreview = @Preview,
                            unreadbycustomer = unreadbycustomer + 1,
                            updatedat = CURRENT_TIMESTAMP
                        WHERE id = @Id",
                        new { Id = conversationId, Preview = preview }, tx);
                }

                tx.Commit();

                return new ChatMessageDto
                {
                    Id = newId,
                    ConversationId = conversationId,
                    SenderRole = senderRole,
                    SenderId = senderId,
                    SenderName = senderName,
                    Content = content,
                    IsRead = false,
                    CreatedAt = DateTime.UtcNow
                };
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        public async Task MarkAsReadAsync(Guid conversationId, string readerRole)
        {
            readerRole = readerRole.ToLowerInvariant();
            if (readerRole != "customer" && readerRole != "admin")
                throw new ArgumentException("readerRole must be 'customer' or 'admin'.");

            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();

            try
            {
                // Mark messages sent by the OTHER role as read.
                var otherRole = readerRole == "customer" ? "admin" : "customer";

                await connection.ExecuteAsync(@"
                    UPDATE chatmessages SET isread = TRUE
                    WHERE conversationid = @Id AND senderrole = @OtherRole AND isread = FALSE",
                    new { Id = conversationId, OtherRole = otherRole }, tx);

                if (readerRole == "customer")
                {
                    await connection.ExecuteAsync(
                        "UPDATE chatconversations SET unreadbycustomer = 0, updatedat = CURRENT_TIMESTAMP WHERE id = @Id",
                        new { Id = conversationId }, tx);
                }
                else
                {
                    await connection.ExecuteAsync(
                        "UPDATE chatconversations SET unreadbyadmin = 0, updatedat = CURRENT_TIMESTAMP WHERE id = @Id",
                        new { Id = conversationId }, tx);
                }

                tx.Commit();
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        public async Task<bool> DeleteConversationAsync(Guid conversationId)
        {
            using var connection = _context.CreateConnection();

            // Messages are removed via ON DELETE CASCADE on chatmessages.conversationid.
            var rowsAffected = await connection.ExecuteAsync(
                "DELETE FROM chatconversations WHERE id = @Id",
                new { Id = conversationId });

            return rowsAffected > 0;
        }

        public async Task<List<Guid>> PurgeStaleConversationsAsync(int retentionHours)
        {
            // Negative or zero retention → no automatic purge. Manual delete still works.
            if (retentionHours <= 0)
                return new List<Guid>();

            using var connection = _context.CreateConnection();

            // For conversations with no messages yet, fall back to createdat so we don't
            // immortalise empty starts.
            var sql = @"
                DELETE FROM chatconversations
                WHERE COALESCE(lastmessageat, createdat) < (CURRENT_TIMESTAMP - (@Hours || ' hours')::interval)
                RETURNING id";

            var deletedIds = (await connection.QueryAsync<Guid>(sql, new { Hours = retentionHours })).ToList();

            if (deletedIds.Count > 0)
                _logger.LogInformation("Purged {Count} stale chat conversations (>{Hours}h inactive)", deletedIds.Count, retentionHours);

            return deletedIds;
        }

        public async Task<bool> IsConversationOwnedByAsync(Guid conversationId, Guid? userId, string? guestToken)
        {
            using var connection = _context.CreateConnection();

            if (userId != null)
            {
                return await connection.ExecuteScalarAsync<bool>(
                    "SELECT EXISTS(SELECT 1 FROM chatconversations WHERE id = @Id AND userid = @UserId AND isactive = TRUE)",
                    new { Id = conversationId, UserId = userId });
            }

            if (!string.IsNullOrWhiteSpace(guestToken))
            {
                return await connection.ExecuteScalarAsync<bool>(
                    "SELECT EXISTS(SELECT 1 FROM chatconversations WHERE id = @Id AND guesttoken = @GuestToken AND isactive = TRUE)",
                    new { Id = conversationId, GuestToken = guestToken });
            }

            return false;
        }

        private static ChatConversationDto MapRowToConversationDto(dynamic r)
        {
            Guid? userId = r.userid;
            string? firstName = r.firstname;
            string? lastName = r.lastname;
            string? userEmail = r.email;
            string? guestName = r.guestname;
            string? guestEmail = r.guestemail;

            string? displayName;
            string? displayEmail;
            bool isGuest = userId == null;

            if (!isGuest)
            {
                displayName = string.Join(" ", new[] { firstName, lastName }.Where(s => !string.IsNullOrWhiteSpace(s)));
                if (string.IsNullOrWhiteSpace(displayName)) displayName = userEmail;
                displayEmail = userEmail;
            }
            else
            {
                displayName = !string.IsNullOrWhiteSpace(guestName) ? guestName : "Guest";
                displayEmail = guestEmail;
            }

            return new ChatConversationDto
            {
                Id = r.id,
                UserId = userId,
                GuestToken = r.guesttoken,
                DisplayName = displayName,
                DisplayEmail = displayEmail,
                IsGuest = isGuest,
                LastMessageAt = r.lastmessageat,
                LastMessagePreview = r.lastmessagepreview,
                UnreadByCustomer = r.unreadbycustomer,
                UnreadByAdmin = r.unreadbyadmin,
                CreatedAt = r.createdat,
                UpdatedAt = r.updatedat
            };
        }
    }
}
