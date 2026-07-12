using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ContactMessageRepo : IContactMessage
    {
        private readonly DapperContext _context;
        private readonly ILogger<ContactMessageRepo> _logger;
        private readonly IEmailService _emailService;

        public ContactMessageRepo(
            DapperContext context,
            ILogger<ContactMessageRepo> logger,
            IEmailService emailService)
        {
            _context = context;
            _logger = logger;
            _emailService = emailService;
        }

        public async Task<ContactMessageDto> SubmitAsync(ContactMessageSubmitDto dto, string? ipAddress, string? userAgent)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                INSERT INTO contactmessages
                    (name, email, phone, subject, message, isread, ipaddress, useragent, createdat)
                VALUES
                    (@Name, @Email, NULLIF(@Phone, ''), @Subject, @Message, FALSE, @IpAddress, @UserAgent, CURRENT_TIMESTAMP)
                RETURNING id, name, email, phone, subject, message, isread, createdat, replytext, repliedat";

            var row = await connection.QueryFirstAsync<dynamic>(sql, new
            {
                dto.Name,
                dto.Email,
                dto.Phone,
                dto.Subject,
                dto.Message,
                IpAddress = ipAddress,
                UserAgent = userAgent
            });

            return MapRow(row);
        }

        public async Task<ContactMessageListDto> ListAsync(int page, int pageSize, bool unreadOnly, string? search = null)
        {
            using var connection = _context.CreateConnection();

            // Clamp paging defensively so a hostile client can't ask for the whole table.
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 200);

            // Build the filter clause dynamically. The `unread` count is always over the
            // full table (it drives the top-of-page badge) — only the filtered total
            // respects the active filters.
            var filters = new List<string>();
            var sqlParams = new DynamicParameters();

            if (unreadOnly) filters.Add("isread = FALSE");

            var trimmedSearch = search?.Trim();
            if (!string.IsNullOrEmpty(trimmedSearch))
            {
                filters.Add("(name ILIKE @Search OR email ILIKE @Search OR subject ILIKE @Search OR message ILIKE @Search)");
                sqlParams.Add("Search", $"%{trimmedSearch}%");
            }

            var whereClause = filters.Count > 0 ? "WHERE " + string.Join(" AND ", filters) : "";

            var countsSql = $@"
                SELECT
                    (SELECT COUNT(*) FROM contactmessages {whereClause})           AS total,
                    (SELECT COUNT(*) FROM contactmessages WHERE isread = FALSE)    AS unread";

            var counts = await connection.QueryFirstAsync<(int total, int unread)>(countsSql, sqlParams);

            sqlParams.Add("Offset", (page - 1) * pageSize);
            sqlParams.Add("Limit", pageSize);

            var listSql = $@"
                SELECT id, name, email, phone, subject, message, isread, createdat, replytext, repliedat
                FROM contactmessages
                {whereClause}
                ORDER BY createdat DESC
                OFFSET @Offset LIMIT @Limit";

            var rows = await connection.QueryAsync<dynamic>(listSql, sqlParams);

            return new ContactMessageListDto
            {
                Items = rows.Select(r => (ContactMessageDto)MapRow(r)).ToList(),
                TotalCount = counts.total,
                UnreadCount = counts.unread,
                Page = page,
                PageSize = pageSize
            };
        }

        public async Task<ContactMessageDto?> GetByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT id, name, email, phone, subject, message, isread, createdat, replytext, repliedat
                FROM contactmessages
                WHERE id = @Id
                LIMIT 1",
                new { Id = id });

            return row == null ? null : MapRow(row);
        }

        public async Task<bool> SetReadAsync(Guid id, bool isRead)
        {
            using var connection = _context.CreateConnection();
            var affected = await connection.ExecuteAsync(
                "UPDATE contactmessages SET isread = @IsRead WHERE id = @Id",
                new { Id = id, IsRead = isRead });
            return affected > 0;
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var affected = await connection.ExecuteAsync(
                "DELETE FROM contactmessages WHERE id = @Id",
                new { Id = id });
            return affected > 0;
        }

        private static ContactMessageDto MapRow(dynamic r) => new()
        {
            Id = r.id,
            Name = r.name,
            Email = r.email,
            Phone = r.phone,
            Subject = r.subject,
            Message = r.message,
            IsRead = r.isread,
            CreatedAt = r.createdat,
            ReplyText = r.replytext,
            RepliedAt = r.repliedat
        };

        public async Task<SendReplyResult> SendReplyAsync(Guid id, string replyText, string brandName)
        {
            if (string.IsNullOrWhiteSpace(replyText))
                return new SendReplyResult { Success = false, ErrorMessage = "Reply cannot be empty." };

            var existing = await GetByIdAsync(id);
            if (existing == null)
                return new SendReplyResult { Success = false, ErrorMessage = "Message no longer exists." };

            // Build the outgoing email. Subject prefixed with "Re:" once.
            var subject = existing.Subject.StartsWith("Re:", StringComparison.OrdinalIgnoreCase)
                ? existing.Subject
                : $"Re: {existing.Subject}";

            var textBody = BuildPlainTextBody(replyText, existing, brandName);
            var htmlBody = BuildHtmlBody(replyText, existing, brandName);

            var sendResult = await _emailService.SendEmailAsync(new SendEmailRequest
            {
                To = existing.Email,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "contact_reply"
            });

            if (!sendResult.Success)
            {
                _logger.LogWarning("Failed to send contact reply for {Id}: {Error}", id, sendResult.ErrorMessage);
                return new SendReplyResult
                {
                    Success = false,
                    ErrorMessage = sendResult.ErrorMessage ?? "Email service rejected the message."
                };
            }

            // Persist the reply on the conversation. Mark as read in the same pass —
            // an admin who's replied has obviously read it.
            using var connection = _context.CreateConnection();
            await connection.ExecuteAsync(@"
                UPDATE contactmessages
                SET replytext = @ReplyText,
                    repliedat = CURRENT_TIMESTAMP,
                    isread    = TRUE
                WHERE id = @Id",
                new { Id = id, ReplyText = replyText });

            _logger.LogInformation("Contact reply for {Id} sent to {Email}", id, existing.Email);

            var updated = await GetByIdAsync(id);
            return new SendReplyResult { Success = true, Message = updated };
        }

        private static string BuildPlainTextBody(string replyText, ContactMessageDto original, string brandName)
        {
            return
                $"{replyText}\n\n" +
                $"— {brandName} support\n\n" +
                "---------- Original message ----------\n" +
                $"From: {original.Name} <{original.Email}>\n" +
                $"Subject: {original.Subject}\n" +
                $"Sent:   {original.CreatedAt:yyyy-MM-dd HH:mm} UTC\n\n" +
                original.Message;
        }

        private static string BuildHtmlBody(string replyText, ContactMessageDto original, string brandName)
        {
            // Tiny inline-styled HTML — most email clients drop external CSS.
            return $@"
<div style=""font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#0f172a; line-height:1.55;"">
  <p style=""white-space:pre-wrap; margin:0 0 1rem;"">{EncodeHtml(replyText)}</p>

  <p style=""margin:0 0 1rem; color:#475569;"">— {EncodeHtml(brandName)} support</p>

  <hr style=""border:none; border-top:1px solid #e2e8f0; margin:1.5rem 0;"" />

  <div style=""font-size:0.875rem; color:#64748b;"">
    <p style=""margin:0 0 0.5rem;""><strong>Original message</strong></p>
    <p style=""margin:0 0 0.25rem;""><strong>From:</strong> {EncodeHtml(original.Name)} &lt;{EncodeHtml(original.Email)}&gt;</p>
    <p style=""margin:0 0 0.25rem;""><strong>Subject:</strong> {EncodeHtml(original.Subject)}</p>
    <p style=""margin:0 0 0.75rem;""><strong>Sent:</strong> {original.CreatedAt:yyyy-MM-dd HH:mm} UTC</p>
    <blockquote style=""margin:0; padding:0.75rem 1rem; background:#f8fafc; border-left:3px solid #cbd5e1; white-space:pre-wrap; color:#0f172a;"">{EncodeHtml(original.Message)}</blockquote>
  </div>
</div>";
        }

        private static string EncodeHtml(string? s)
        {
            if (string.IsNullOrEmpty(s)) return string.Empty;
            return System.Net.WebUtility.HtmlEncode(s);
        }
    }
}
