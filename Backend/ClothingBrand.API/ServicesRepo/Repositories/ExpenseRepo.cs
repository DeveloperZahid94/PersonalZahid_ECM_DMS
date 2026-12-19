using System.Data;
using System.Globalization;
using System.Text.RegularExpressions;
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Npgsql;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// The expense tracker. What is owed on an expense is never stored: it is the amount less its
    /// live (not voided) payments. Payments are never edited, only voided with a reason, so the
    /// history of every rupee stays. A supplier's advance is what was paid to them ahead of any
    /// bill, less what was later taken from it.
    /// </summary>
    public partial class ExpenseRepo : IExpense
    {
        private static readonly string[] Methods = ["cash", "upi", "bank", "card", "cheque"];
        private const decimal MaxAmount = 9_999_999_999.99m;

        // Money paid against the expense `e`, by any method.
        private const string PaidOfExpense =
            "COALESCE((SELECT SUM(p.Amount) FROM ExpensePayments p WHERE p.ExpenseId = e.Id AND p.VoidedAt IS NULL), 0)";
        // Unused advance the supplier `s` holds: advances given, less payments taken from the advance.
        private const string AdvanceOfSupplier = @"COALESCE((SELECT SUM(CASE WHEN p.Kind = 'advance' THEN p.Amount ELSE -p.Amount END)
            FROM ExpensePayments p WHERE p.SupplierId = s.Id AND p.VoidedAt IS NULL AND (p.Kind = 'advance' OR p.Method = 'advance')), 0)";
        // Still owed to the supplier `s` on every live expense, whatever its date.
        private const string OwedToSupplier = @"COALESCE((SELECT SUM(x.Amount - COALESCE((SELECT SUM(p.Amount) FROM ExpensePayments p
            WHERE p.ExpenseId = x.Id AND p.VoidedAt IS NULL), 0)) FROM Expenses x WHERE x.SupplierId = s.Id AND x.VoidedAt IS NULL), 0)";

        // One expense as a row. Needs @today.
        private const string RowSelect = @"
            SELECT e.Id, to_char(e.ExpenseDate, 'YYYY-MM-DD') AS Date, e.CategoryId, c.Name AS Category, e.SupplierId, s.Name AS Supplier,
                   e.Description, e.Reference, e.Amount, x.Paid,
                   CASE WHEN e.VoidedAt IS NOT NULL THEN 0 ELSE e.Amount - x.Paid END AS Due,
                   CASE WHEN e.VoidedAt IS NOT NULL THEN 'void' WHEN x.Paid >= e.Amount THEN 'paid'
                        WHEN x.Paid > 0 THEN 'partial' ELSE 'unpaid' END AS Status,
                   to_char(e.DueDate, 'YYYY-MM-DD') AS DueDate,
                   (e.VoidedAt IS NULL AND x.Paid < e.Amount AND e.DueDate < @today::date) AS Overdue,
                   e.CreatedAt";
        private const string RowFrom = @"
            FROM Expenses e
            JOIN ExpenseCategories c ON c.Id = e.CategoryId
            LEFT JOIN Suppliers s ON s.Id = e.SupplierId
            CROSS JOIN LATERAL (SELECT " + PaidOfExpense + " AS Paid) x";

        private readonly DapperContext _context;

        public ExpenseRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<bool> IsInstalledAsync()
        {
            using var connection = _context.CreateConnection();
            return await connection.ExecuteScalarAsync<bool>("SELECT to_regclass('public.expensepayments') IS NOT NULL");
        }

        // ------------------------------------------------------------------ expenses

        public async Task<ExpensePageDto> ListAsync(ExpenseListQuery query)
        {
            var (from, to) = Range(query.From, query.To, maxDays: 3660);
            var statusFilter = (query.Status ?? "all").ToLowerInvariant() switch
            {
                "all" or "" => "TRUE",
                "owed" => "Status IN ('unpaid', 'partial')",
                "unpaid" => "Status = 'unpaid'",
                "partial" => "Status = 'partial'",
                "paid" => "Status = 'paid'",
                "void" => "Status = 'void'",
                "overdue" => "Overdue",
                _ => throw new ExpenseProblem("Choose a status: all, owed, paid or void.")
            };
            var q = Clean(query.Q);
            var pageSize = Math.Clamp(query.PageSize, 1, 100);
            var page = Math.Max(query.Page, 1);

            var cte = @"WITH r AS (" + RowSelect + RowFrom + @"
                WHERE e.ExpenseDate BETWEEN @from::date AND @to::date
                  AND (@supplierId::uuid IS NULL OR e.SupplierId = @supplierId::uuid)
                  AND (@categoryId::uuid IS NULL OR e.CategoryId = @categoryId::uuid)
                  AND (@q::text IS NULL OR c.Name ILIKE @q OR s.Name ILIKE @q OR e.Description ILIKE @q OR e.Reference ILIKE @q
                       OR EXISTS (SELECT 1 FROM ExpensePayments p WHERE p.ExpenseId = e.Id AND p.TransactionRef ILIKE @q)))";

            var sql = cte + @"
                SELECT COUNT(*) FILTER (WHERE Status <> 'void') AS Count,
                       COALESCE(SUM(Amount) FILTER (WHERE Status <> 'void'), 0) AS Spent,
                       COALESCE(SUM(Paid) FILTER (WHERE Status <> 'void'), 0) AS Paid,
                       COALESCE(SUM(Due) FILTER (WHERE Status IN ('unpaid', 'partial')), 0) AS Owed,
                       COUNT(*) FILTER (WHERE Status = 'unpaid') AS Unpaid,
                       COUNT(*) FILTER (WHERE Status = 'partial') AS Partial,
                       COUNT(*) FILTER (WHERE Status = 'paid') AS PaidCount,
                       COUNT(*) FILTER (WHERE Status = 'void') AS Void,
                       COUNT(*) FILTER (WHERE Overdue) AS Overdue
                FROM r;
                " + cte + " SELECT COUNT(*) FROM r WHERE " + statusFilter + @";
                " + cte + " SELECT * FROM r WHERE " + statusFilter + @"
                ORDER BY Date DESC, CreatedAt DESC LIMIT @take OFFSET @skip;";

            using var connection = _context.CreateConnection();
            using var grid = await connection.QueryMultipleAsync(sql, new
            {
                today = Ds(Today), from = Ds(from), to = Ds(to), supplierId = query.SupplierId, categoryId = query.CategoryId,
                q = q == null ? null : "%" + Like(q) + "%", take = pageSize, skip = (page - 1) * pageSize
            });
            return new ExpensePageDto
            {
                Summary = await grid.ReadSingleAsync<ExpenseSummaryDto>(),
                Total = await grid.ReadSingleAsync<int>(),
                Items = (await grid.ReadAsync<ExpenseRowDto>()).ToList()
            };
        }

        public async Task<ExpenseDetailDto?> GetAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            return await GetAsync(connection, null, id);
        }

        private static async Task<ExpenseDetailDto?> GetAsync(IDbConnection connection, IDbTransaction? transaction, Guid id)
        {
            var expense = await connection.QuerySingleOrDefaultAsync<ExpenseDetailDto>(RowSelect + @",
                       e.Version, e.VoidedAt, e.VoidReason,
                       NULLIF(btrim(COALESCE(cb.FirstName, '') || ' ' || COALESCE(cb.LastName, '')), '') AS CreatedBy,
                       NULLIF(btrim(COALESCE(vb.FirstName, '') || ' ' || COALESCE(vb.LastName, '')), '') AS VoidedBy,
                       CASE WHEN s.Id IS NULL THEN 0 ELSE " + AdvanceOfSupplier + @" END AS AdvanceAvailable
                " + RowFrom + @"
                LEFT JOIN Users cb ON cb.Id = e.CreatedBy
                LEFT JOIN Users vb ON vb.Id = e.VoidedBy
                WHERE e.Id = @id", new { id, today = Ds(Today) }, transaction);
            if (expense == null) return null;

            expense.Payments = (await connection.QueryAsync<ExpensePaymentDto>(@"
                SELECT p.Id, p.Kind, p.Amount, p.Method, to_char(p.PaidOn, 'YYYY-MM-DD') AS PaidOn, p.TransactionRef, p.Note,
                       NULLIF(btrim(COALESCE(u.FirstName, '') || ' ' || COALESCE(u.LastName, '')), '') AS By,
                       p.CreatedAt AS At, p.VoidedAt, p.VoidReason
                FROM ExpensePayments p
                LEFT JOIN Users u ON u.Id = p.CreatedBy
                WHERE p.ExpenseId = @id
                ORDER BY p.PaidOn, p.CreatedAt", new { id }, transaction)).ToList();
            return expense;
        }

        public async Task<ExpenseDetailDto> CreateAsync(ExpenseSaveDto d, Guid userId)
        {
            var key = d.Key ?? Guid.NewGuid();
            using var connection = Open();
            using var transaction = connection.BeginTransaction();

            var existing = await connection.ExecuteScalarAsync<Guid?>(
                "SELECT Id FROM Expenses WHERE IdempotencyKey = @key", new { key }, transaction);
            if (existing is Guid already)
            {
                transaction.Commit();
                return await DuplicateAsync(connection, already);
            }

            var amount = Money(d.Amount, "the amount spent");
            var date = Day(d.Date, "date") ?? Today;
            CheckDay(date, "date");
            var useAdvance = Money(d.UseAdvance, "the advance to use", allowZero: true);

            Guid? supplierId = d.SupplierId;
            if (supplierId is Guid sid)
            {
                // Locked while an advance is spent, so the same advance cannot be used twice at once.
                await SupplierLiveAsync(connection, transaction, sid, lockRow: useAdvance > 0);
            }
            if (useAdvance > 0)
            {
                if (supplierId == null) throw new ExpenseProblem("Choose the supplier whose advance you are using.");
                if (useAdvance > amount) throw new ExpenseProblem("The advance used cannot be more than the amount spent.");
                var held = await AdvanceAsync(connection, transaction, supplierId.Value);
                if (useAdvance > held) throw new ExpenseProblem($"This supplier's advance is only {Rupees(held)}.", 422);
            }

            var left = amount - useAdvance;
            var mode = (d.Payment ?? "full").Trim().ToLowerInvariant();
            var paidNow = mode switch
            {
                "full" => left,
                "credit" => 0m,
                "part" => Money(d.PaidNow, "the amount paid now", allowZero: true),
                _ => throw new ExpenseProblem("Choose how it was paid: in full, part paid or on credit.")
            };
            if (mode == "part" && (paidNow <= 0 || paidNow >= left))
                throw new ExpenseProblem($"For part paid, enter an amount above zero and below {Rupees(left)}. Otherwise choose paid in full or on credit.");

            var owed = left - paidNow;
            if (owed > 0 && supplierId == null)
                throw new ExpenseProblem("Choose the supplier you owe the rest to.", 422);
            var method = paidNow > 0 ? PayMethod(d.Method) : null;
            var dueDate = owed > 0 ? Day(d.DueDate, "pay-by date") : null;
            if (dueDate < date) throw new ExpenseProblem("The pay-by date cannot be before the expense date.");

            var categoryId = await CategoryAsync(connection, transaction, d.Category);
            var id = await connection.ExecuteScalarAsync<Guid?>(@"
                INSERT INTO Expenses (ExpenseDate, CategoryId, SupplierId, Amount, Description, Reference, DueDate, IdempotencyKey, CreatedBy)
                VALUES (@date::date, @categoryId, @supplierId, @amount, @description, @reference, @dueDate::date, @key, @userId)
                ON CONFLICT (IdempotencyKey) DO NOTHING
                RETURNING Id", new
            {
                date = Ds(date), categoryId, supplierId, amount,
                description = Text(d.Description, 300, "Remarks"), reference = Text(d.Reference, 60, "The bill number"),
                dueDate = dueDate is DateOnly due ? Ds(due) : null, key, userId
            }, transaction);
            if (id == null)
            {
                // The same form was saved twice at the same moment; the other save won.
                transaction.Rollback();
                return await DuplicateAsync(connection, await connection.ExecuteScalarAsync<Guid>(
                    "SELECT Id FROM Expenses WHERE IdempotencyKey = @key", new { key }));
            }

            if (useAdvance > 0)
                await AddPaymentAsync(connection, transaction, id.Value, supplierId, "advance", useAdvance, date, null, "Adjusted from advance", Guid.NewGuid(), userId);
            if (paidNow > 0)
                await AddPaymentAsync(connection, transaction, id.Value, supplierId, method!, paidNow, date,
                    Text(d.TransactionRef, 60, "The transaction reference"), null, Guid.NewGuid(), userId);

            transaction.Commit();
            return (await GetAsync(connection, null, id.Value))!;
        }

        public async Task<ExpenseDetailDto> UpdateAsync(Guid id, ExpenseSaveDto d)
        {
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            var e = await LockExpenseAsync(connection, transaction, id);
            if (e.VoidedAt != null) throw new ExpenseProblem("This expense was voided, so it cannot be changed.", 422);
            if (e.Version != d.Version)
                throw new ExpenseProblem("Someone else changed this expense. Close it, open it again and redo your change.", 409);

            var amount = Money(d.Amount, "the amount spent");
            var date = Day(d.Date, "date") ?? e.ExpenseDate;
            CheckDay(date, "date");
            var paid = await connection.ExecuteScalarAsync<decimal>(
                "SELECT COALESCE(SUM(Amount), 0) FROM ExpensePayments WHERE ExpenseId = @id AND VoidedAt IS NULL", new { id }, transaction);
            if (amount < paid)
                throw new ExpenseProblem($"The amount cannot be less than the {Rupees(paid)} already paid. Void a payment first if it was wrong.", 422);

            var supplierId = d.SupplierId;
            if (supplierId != e.SupplierId)
            {
                if (supplierId is Guid sid) await SupplierLiveAsync(connection, transaction, sid, lockRow: false);
                if (paid > 0 || await connection.ExecuteScalarAsync<bool>(
                        "SELECT EXISTS (SELECT 1 FROM ExpensePayments WHERE ExpenseId = @id AND VoidedAt IS NULL)", new { id }, transaction))
                    throw new ExpenseProblem("Its payments belong to the first supplier. Void them before changing the supplier.", 422);
            }
            if (paid < amount && supplierId == null)
                throw new ExpenseProblem("Choose the supplier you owe the rest to.", 422);
            var dueDate = paid < amount ? Day(d.DueDate, "pay-by date") : null;
            if (dueDate < date) throw new ExpenseProblem("The pay-by date cannot be before the expense date.");

            var categoryId = await CategoryAsync(connection, transaction, d.Category);
            await connection.ExecuteAsync(@"
                UPDATE Expenses SET ExpenseDate = @date::date, CategoryId = @categoryId, SupplierId = @supplierId, Amount = @amount,
                       Description = @description, Reference = @reference, DueDate = @dueDate::date,
                       Version = Version + 1, UpdatedAt = (NOW() AT TIME ZONE 'UTC')
                WHERE Id = @id", new
            {
                id, date = Ds(date), categoryId, supplierId, amount,
                description = Text(d.Description, 300, "Remarks"), reference = Text(d.Reference, 60, "The bill number"),
                dueDate = dueDate is DateOnly due ? Ds(due) : null
            }, transaction);
            transaction.Commit();
            return (await GetAsync(connection, null, id))!;
        }

        public async Task<ExpenseDetailDto> PayAsync(Guid id, ExpensePayDto d, Guid userId)
        {
            var key = d.Key ?? Guid.NewGuid();
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            var e = await LockExpenseAsync(connection, transaction, id);
            if (await connection.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM ExpensePayments WHERE IdempotencyKey = @key)", new { key }, transaction))
            {
                transaction.Commit();
                return await DuplicateAsync(connection, id);
            }
            if (e.VoidedAt != null) throw new ExpenseProblem("This expense was voided, so it cannot be paid.", 422);

            var amount = Money(d.Amount, "the amount paid");
            var paid = await connection.ExecuteScalarAsync<decimal>(
                "SELECT COALESCE(SUM(Amount), 0) FROM ExpensePayments WHERE ExpenseId = @id AND VoidedAt IS NULL", new { id }, transaction);
            var due = e.Amount - paid;
            if (due <= 0) throw new ExpenseProblem("This expense is already paid in full.", 422);
            if (amount > due) throw new ExpenseProblem($"That is more than the {Rupees(due)} still owed.", 422);

            var method = (d.Method ?? "").ToLowerInvariant() == "advance" ? "advance" : PayMethod(d.Method);
            if (method == "advance")
            {
                if (e.SupplierId == null) throw new ExpenseProblem("Only an expense from a supplier can be paid from their advance.", 422);
                await SupplierLiveAsync(connection, transaction, e.SupplierId.Value, lockRow: true);
                var held = await AdvanceAsync(connection, transaction, e.SupplierId.Value);
                if (amount > held) throw new ExpenseProblem($"This supplier's advance is only {Rupees(held)}.", 422);
            }
            var paidOn = Day(d.PaidOn, "payment date") ?? Today;
            CheckDay(paidOn, "payment date");

            await AddPaymentAsync(connection, transaction, id, e.SupplierId, method, amount, paidOn,
                method == "advance" ? null : Text(d.TransactionRef, 60, "The transaction reference"), Text(d.Note, 200, "The note"), key, userId);
            transaction.Commit();
            return (await GetAsync(connection, null, id))!;
        }

        public async Task VoidAsync(Guid id, string? reason, Guid userId)
        {
            var why = Reason(reason);
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            var e = await LockExpenseAsync(connection, transaction, id);
            if (e.VoidedAt != null) { transaction.Commit(); return; }

            // Money taken from an advance goes back to the advance with it.
            await connection.ExecuteAsync(@"
                UPDATE ExpensePayments SET VoidedAt = (NOW() AT TIME ZONE 'UTC'), VoidedBy = @userId, VoidReason = @reason
                WHERE ExpenseId = @id AND VoidedAt IS NULL", new { id, userId, reason = Cut("Expense voided: " + why, 300) }, transaction);
            await connection.ExecuteAsync(@"
                UPDATE Expenses SET VoidedAt = (NOW() AT TIME ZONE 'UTC'), VoidedBy = @userId, VoidReason = @why,
                       Version = Version + 1, UpdatedAt = (NOW() AT TIME ZONE 'UTC')
                WHERE Id = @id", new { id, userId, why }, transaction);
            transaction.Commit();
        }

        public async Task VoidPaymentAsync(Guid paymentId, string? reason, Guid userId)
        {
            var why = Reason(reason);
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            var p = await connection.QuerySingleOrDefaultAsync<(string Kind, Guid? SupplierId, decimal Amount, DateTime? VoidedAt)>(
                "SELECT Kind, SupplierId, Amount, VoidedAt FROM ExpensePayments WHERE Id = @paymentId FOR UPDATE", new { paymentId }, transaction);
            if (p.Kind == null) throw new ExpenseProblem("That payment was not found.", 404);
            if (p.VoidedAt != null) { transaction.Commit(); return; }

            if (p.Kind == "advance")
            {
                await connection.ExecuteAsync("SELECT 1 FROM Suppliers WHERE Id = @id FOR UPDATE", new { id = p.SupplierId }, transaction);
                if (await AdvanceAsync(connection, transaction, p.SupplierId!.Value) < p.Amount)
                    throw new ExpenseProblem("Part of this advance was already used to pay bills. Void those payments first.", 422);
            }
            await connection.ExecuteAsync(@"
                UPDATE ExpensePayments SET VoidedAt = (NOW() AT TIME ZONE 'UTC'), VoidedBy = @userId, VoidReason = @why
                WHERE Id = @paymentId", new { paymentId, userId, why }, transaction);
            transaction.Commit();
        }

        public async Task<List<ExpenseCategoryDto>> GetCategoriesAsync()
        {
            using var connection = _context.CreateConnection();
            return (await connection.QueryAsync<ExpenseCategoryDto>(@"
                SELECT c.Id, c.Name, COUNT(e.Id)::int AS Uses
                FROM ExpenseCategories c
                LEFT JOIN Expenses e ON e.CategoryId = c.Id AND e.VoidedAt IS NULL
                GROUP BY c.Id, c.Name
                ORDER BY COUNT(e.Id) DESC, c.Name")).ToList();
        }

        // ------------------------------------------------------------------ suppliers

        private const string SupplierSelect = @"
            SELECT s.Id, s.Name, s.Phone, s.Email, s.Gstin, s.Address, s.Note, s.Version, s.IsArchived AS Archived,
                   " + OwedToSupplier + @" AS Owed,
                   " + AdvanceOfSupplier + @" AS Advance,
                   (SELECT COUNT(*)::int FROM Expenses x WHERE x.SupplierId = s.Id AND x.VoidedAt IS NULL
                      AND x.Amount > COALESCE((SELECT SUM(p.Amount) FROM ExpensePayments p WHERE p.ExpenseId = x.Id AND p.VoidedAt IS NULL), 0)) AS OpenBills,
                   COALESCE((SELECT SUM(x.Amount) FROM Expenses x WHERE x.SupplierId = s.Id AND x.VoidedAt IS NULL), 0) AS Bought,
                   to_char(GREATEST((SELECT MAX(x.ExpenseDate) FROM Expenses x WHERE x.SupplierId = s.Id AND x.VoidedAt IS NULL),
                                    (SELECT MAX(p.PaidOn) FROM ExpensePayments p WHERE p.SupplierId = s.Id AND p.VoidedAt IS NULL)), 'YYYY-MM-DD') AS LastActivity
            FROM Suppliers s";

        public async Task<List<SupplierDto>> GetSuppliersAsync(bool includeArchived)
        {
            using var connection = _context.CreateConnection();
            return (await connection.QueryAsync<SupplierDto>(
                "SELECT * FROM (" + SupplierSelect + " WHERE @all OR NOT s.IsArchived) t ORDER BY Archived, Owed DESC, LOWER(Name)",
                new { all = includeArchived })).ToList();
        }

        public async Task<SupplierLedgerDto?> GetSupplierLedgerAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            return await LedgerAsync(connection, id);
        }

        private static async Task<SupplierLedgerDto?> LedgerAsync(IDbConnection connection, Guid id)
        {
            var supplier = await connection.QuerySingleOrDefaultAsync<SupplierLedgerDto>(SupplierSelect + " WHERE s.Id = @id", new { id });
            if (supplier == null) return null;

            supplier.Open = (await connection.QueryAsync<SupplierOpenBillDto>(@"
                SELECT * FROM (
                    SELECT e.Id, to_char(e.ExpenseDate, 'YYYY-MM-DD') AS Date, c.Name AS Category, e.Description, e.Reference, e.Amount,
                           e.Amount - " + PaidOfExpense + @" AS Due, to_char(e.DueDate, 'YYYY-MM-DD') AS DueDate,
                           COALESCE(e.DueDate < @today::date, FALSE) AS Overdue, e.ExpenseDate AS Sort
                    FROM Expenses e JOIN ExpenseCategories c ON c.Id = e.CategoryId
                    WHERE e.SupplierId = @id AND e.VoidedAt IS NULL) t
                WHERE Due > 0 ORDER BY Sort", new { id, today = Ds(Today) })).ToList();

            supplier.Entries = (await connection.QueryAsync<SupplierLedgerEntryDto>(@"
                SELECT * FROM (
                    SELECT 'bill' AS Type, e.Id, e.Id AS ExpenseId, to_char(e.ExpenseDate, 'YYYY-MM-DD') AS Date, e.Amount, NULL AS Method,
                           c.Name || COALESCE(' · ' || e.Description, '') AS Text, e.Reference, e.VoidedAt IS NOT NULL AS Voided, e.VoidReason,
                           e.ExpenseDate AS SortDay, e.CreatedAt AS SortAt
                    FROM Expenses e JOIN ExpenseCategories c ON c.Id = e.CategoryId
                    WHERE e.SupplierId = @id
                    UNION ALL
                    SELECT CASE WHEN p.Kind = 'advance' THEN 'advance' WHEN p.Method = 'advance' THEN 'from_advance' ELSE 'payment' END,
                           p.Id, p.ExpenseId, to_char(p.PaidOn, 'YYYY-MM-DD'), p.Amount, p.Method, p.Note, p.TransactionRef,
                           p.VoidedAt IS NOT NULL, p.VoidReason, p.PaidOn, p.CreatedAt
                    FROM ExpensePayments p
                    WHERE p.SupplierId = @id) t
                ORDER BY SortDay DESC, SortAt DESC
                LIMIT 300", new { id })).ToList();
            return supplier;
        }

        public async Task<SupplierDto> SaveSupplierAsync(Guid? id, SupplierSaveDto d)
        {
            var name = Spaces().Replace(d.Name ?? "", " ").Trim();
            if (name.Length == 0) throw new ExpenseProblem("Enter the supplier's name.");
            if (name.Length > 120) throw new ExpenseProblem("The name can be up to 120 characters.");
            var email = Text(d.Email, 150, "The email");
            if (email != null && !EmailShape().IsMatch(email)) throw new ExpenseProblem("Enter an email like name@example.com, or leave it empty.");
            var gstin = Text(d.Gstin, 15, "The GSTIN")?.ToUpperInvariant();
            if (gstin != null && !GstinShape().IsMatch(gstin)) throw new ExpenseProblem("A GSTIN has 15 letters and digits, like 01ABCDE1234F1Z5. Leave it empty if they have none.");
            var values = new
            {
                id, name, phone = Text(d.Phone, 30, "The phone number"), email, gstin,
                address = Text(d.Address, 300, "The address"), note = Text(d.Note, 300, "The note"), version = d.Version
            };

            using var connection = _context.CreateConnection();
            try
            {
                Guid? saved = id == null
                    ? await connection.ExecuteScalarAsync<Guid>(@"
                        INSERT INTO Suppliers (Name, Phone, Email, Gstin, Address, Note)
                        VALUES (@name, @phone, @email, @gstin, @address, @note) RETURNING Id", values)
                    : await connection.ExecuteScalarAsync<Guid?>(@"
                        UPDATE Suppliers SET Name = @name, Phone = @phone, Email = @email, Gstin = @gstin, Address = @address, Note = @note,
                               Version = Version + 1, UpdatedAt = (NOW() AT TIME ZONE 'UTC')
                        WHERE Id = @id AND Version = @version AND NOT IsArchived RETURNING Id", values);
                if (saved == null)
                {
                    var exists = await connection.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM Suppliers WHERE Id = @id AND NOT IsArchived)", new { id });
                    throw exists
                        ? new ExpenseProblem("Someone else changed this supplier. Close it, open it again and redo your change.", 409)
                        : new ExpenseProblem("That supplier was not found.", 404);
                }
                return (await connection.QuerySingleAsync<SupplierDto>(SupplierSelect + " WHERE s.Id = @id", new { id = saved }));
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                throw new ExpenseProblem($"There is already a supplier called \"{name}\".", 409);
            }
        }

        public async Task ArchiveSupplierAsync(Guid id)
        {
            using var connection = Open();
            using var transaction = connection.BeginTransaction();
            await SupplierLiveAsync(connection, transaction, id, lockRow: true);
            var balances = await connection.QuerySingleAsync<(decimal Owed, decimal Advance)>(
                "SELECT " + OwedToSupplier + ", " + AdvanceOfSupplier + " FROM Suppliers s WHERE s.Id = @id", new { id }, transaction);
            if (balances.Owed > 0) throw new ExpenseProblem($"You still owe this supplier {Rupees(balances.Owed)}. Settle it before archiving.", 422);
            if (balances.Advance != 0) throw new ExpenseProblem($"This supplier holds {Rupees(balances.Advance)} of your advance. Use or void it before archiving.", 422);
            await connection.ExecuteAsync("UPDATE Suppliers SET IsArchived = TRUE, Version = Version + 1, UpdatedAt = (NOW() AT TIME ZONE 'UTC') WHERE Id = @id", new { id }, transaction);
            transaction.Commit();
        }

        public async Task RestoreSupplierAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            try
            {
                var restored = await connection.ExecuteAsync(
                    "UPDATE Suppliers SET IsArchived = FALSE, Version = Version + 1, UpdatedAt = (NOW() AT TIME ZONE 'UTC') WHERE Id = @id AND IsArchived", new { id });
                if (restored == 0 && !await connection.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM Suppliers WHERE Id = @id)", new { id }))
                    throw new ExpenseProblem("That supplier was not found.", 404);
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                throw new ExpenseProblem("Another supplier now has this name. Rename that one first.", 409);
            }
        }

        public async Task<SupplierLedgerDto> GiveAdvanceAsync(Guid supplierId, SupplierAdvanceDto d, Guid userId)
        {
            var key = d.Key ?? Guid.NewGuid();
            using var connection = Open();
            using (var transaction = connection.BeginTransaction())
            {
                await SupplierLiveAsync(connection, transaction, supplierId, lockRow: true);
                if (!await connection.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM ExpensePayments WHERE IdempotencyKey = @key)", new { key }, transaction))
                {
                    var amount = Money(d.Amount, "the advance");
                    var method = PayMethod(d.Method);
                    var paidOn = Day(d.PaidOn, "payment date") ?? Today;
                    CheckDay(paidOn, "payment date");
                    await connection.ExecuteAsync(@"
                        INSERT INTO ExpensePayments (Kind, SupplierId, Method, Amount, PaidOn, TransactionRef, Note, IdempotencyKey, CreatedBy)
                        VALUES ('advance', @supplierId, @method, @amount, @paidOn::date, @reference, @note, @key, @userId)", new
                    {
                        supplierId, method, amount, paidOn = Ds(paidOn),
                        reference = Text(d.TransactionRef, 60, "The transaction reference"), note = Text(d.Note, 200, "The note"), key, userId
                    }, transaction);
                }
                transaction.Commit();
            }
            return (await LedgerAsync(connection, supplierId))!;
        }

        // ------------------------------------------------------------------ report

        public async Task<ExpenseReportDto> GetReportAsync(string? fromText, string? toText)
        {
            var (from, to) = Range(fromText, toText, maxDays: 366);
            var days = to.DayNumber - from.DayNumber + 1;
            var p = new
            {
                from = Ds(from), to = Ds(to), prevFrom = Ds(from.AddDays(-days)), prevTo = Ds(from.AddDays(-1)), today = Ds(Today)
            };

            const string Live = @"WITH e AS (SELECT e.*, " + PaidOfExpense + @" AS Paid FROM Expenses e WHERE e.VoidedAt IS NULL)";
            const string Out = @"WITH o AS (SELECT * FROM ExpensePayments WHERE VoidedAt IS NULL AND Method <> 'advance' AND PaidOn BETWEEN @from::date AND @to::date)";
            var sql = Live + @"
                SELECT COALESCE(SUM(Amount) FILTER (WHERE ExpenseDate BETWEEN @from::date AND @to::date), 0) AS Spent,
                       COUNT(*) FILTER (WHERE ExpenseDate BETWEEN @from::date AND @to::date)::int AS Count,
                       COALESCE(SUM(Amount) FILTER (WHERE ExpenseDate BETWEEN @prevFrom::date AND @prevTo::date), 0) AS PreviousSpent,
                       COALESCE(SUM(Amount - Paid) FILTER (WHERE ExpenseDate BETWEEN @from::date AND @to::date), 0) AS OnCredit,
                       COALESCE(SUM(Amount - Paid), 0) AS OwedNow,
                       COUNT(*) FILTER (WHERE Paid < Amount AND DueDate < @today::date)::int AS OverdueCount,
                       COALESCE(SUM(Amount - Paid) FILTER (WHERE Paid < Amount AND DueDate < @today::date), 0) AS OverdueAmount
                FROM e;
                " + Out + @" SELECT Method, Kind, SUM(Amount) AS Amount FROM o GROUP BY Method, Kind;
                SELECT COALESCE(SUM(p.Amount), 0) FROM ExpensePayments p JOIN Expenses e ON e.Id = p.ExpenseId
                WHERE p.VoidedAt IS NULL AND e.VoidedAt IS NULL AND p.Method <> 'advance' AND p.PaidOn = e.ExpenseDate
                  AND e.ExpenseDate BETWEEN @from::date AND @to::date;
                SELECT COALESCE(SUM(" + AdvanceOfSupplier + @"), 0) FROM Suppliers s;
                SELECT c.Name, SUM(e.Amount) AS Amount, COUNT(*)::int AS Count
                FROM Expenses e JOIN ExpenseCategories c ON c.Id = e.CategoryId
                WHERE e.VoidedAt IS NULL AND e.ExpenseDate BETWEEN @from::date AND @to::date
                GROUP BY c.Name ORDER BY SUM(e.Amount) DESC;
                SELECT * FROM (
                    SELECT s.Id, s.Name,
                           COALESCE((SELECT SUM(x.Amount) FROM Expenses x WHERE x.SupplierId = s.Id AND x.VoidedAt IS NULL
                                       AND x.ExpenseDate BETWEEN @from::date AND @to::date), 0) AS Spent,
                           COALESCE((SELECT SUM(p.Amount) FROM ExpensePayments p WHERE p.SupplierId = s.Id AND p.VoidedAt IS NULL
                                       AND p.Method <> 'advance' AND p.PaidOn BETWEEN @from::date AND @to::date), 0) AS Paid,
                           " + OwedToSupplier + @" AS Owed,
                           " + AdvanceOfSupplier + @" AS Advance
                    FROM Suppliers s) t
                WHERE Spent <> 0 OR Paid <> 0 OR Owed <> 0 OR Advance <> 0
                ORDER BY Owed DESC, Spent DESC, Name;
                SELECT to_char(d, 'YYYY-MM-DD') AS Day,
                       COALESCE((SELECT SUM(Amount) FROM Expenses WHERE VoidedAt IS NULL AND ExpenseDate = d::date), 0) AS Spent,
                       COALESCE((SELECT SUM(Amount) FROM ExpensePayments WHERE VoidedAt IS NULL AND Method <> 'advance' AND PaidOn = d::date), 0) AS Paid
                FROM generate_series(@from::date, @to::date, interval '1 day') d ORDER BY d;
                SELECT COALESCE(SUM(TotalAmount), 0) AS Sales, COUNT(*)::int AS Orders,
                       COALESCE(SUM(TotalAmount) FILTER (WHERE Source = 'Store'), 0) AS Store FROM Orders
                WHERE PaymentStatus = 'Paid' AND Status NOT IN ('Cancelled', 'Returned', 'Refunded')
                  AND (CreatedAt + interval '330 minutes')::date BETWEEN @from::date AND @to::date;";

            using var connection = _context.CreateConnection();
            using var grid = await connection.QueryMultipleAsync(sql, p);
            var report = await grid.ReadSingleAsync<ExpenseReportDto>();
            report.From = p.from;
            report.To = p.to;
            var outRows = (await grid.ReadAsync<(string Method, string Kind, decimal Amount)>()).ToList();
            report.PaidOut = outRows.Sum(r => r.Amount);
            report.AdvancesGiven = outRows.Where(r => r.Kind == "advance").Sum(r => r.Amount);
            report.ByMethod = Methods.ToDictionary(m => m, m => outRows.Where(r => r.Method == m).Sum(r => r.Amount));
            report.PaidOnSpot = await grid.ReadSingleAsync<decimal>();
            report.AdvanceNow = await grid.ReadSingleAsync<decimal>();
            report.ByCategory = (await grid.ReadAsync<ExpenseReportCategoryDto>()).ToList();
            report.BySupplier = (await grid.ReadAsync<ExpenseReportSupplierDto>()).ToList();
            report.Daily = (await grid.ReadAsync<ExpenseReportDayDto>()).ToList();
            var sales = await grid.ReadSingleAsync<(decimal Sales, int Orders, decimal Store)>();
            report.Sales = sales.Sales;
            report.SalesOrders = sales.Orders;
            report.SalesStore = sales.Store;
            report.SalesOnline = sales.Sales - sales.Store;
            return report;
        }

        // ------------------------------------------------------------------ helpers

        private IDbConnection Open()
        {
            var connection = _context.CreateConnection();
            connection.Open();
            return connection;
        }

        private static async Task<ExpenseDetailDto> DuplicateAsync(IDbConnection connection, Guid id)
        {
            var expense = (await GetAsync(connection, null, id))!;
            expense.Duplicate = true;
            return expense;
        }

        private sealed class LockedExpense
        {
            public decimal Amount { get; set; }
            public Guid? SupplierId { get; set; }
            public string ExpenseDay { get; set; } = "";
            public DateOnly ExpenseDate => DateOnly.ParseExact(ExpenseDay, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            public int Version { get; set; }
            public DateTime? VoidedAt { get; set; }
        }

        private static async Task<LockedExpense> LockExpenseAsync(IDbConnection connection, IDbTransaction transaction, Guid id)
            => await connection.QuerySingleOrDefaultAsync<LockedExpense>(@"
                   SELECT Amount, SupplierId, to_char(ExpenseDate, 'YYYY-MM-DD') AS ExpenseDay, Version, VoidedAt
                   FROM Expenses WHERE Id = @id FOR UPDATE", new { id }, transaction)
               ?? throw new ExpenseProblem("That expense was not found.", 404);

        private static async Task SupplierLiveAsync(IDbConnection connection, IDbTransaction transaction, Guid id, bool lockRow)
        {
            var archived = await connection.ExecuteScalarAsync<bool?>(
                "SELECT IsArchived FROM Suppliers WHERE Id = @id" + (lockRow ? " FOR UPDATE" : ""), new { id }, transaction);
            if (archived == null) throw new ExpenseProblem("That supplier was not found.", 404);
            if (archived == true) throw new ExpenseProblem("That supplier is archived. Restore them first.", 422);
        }

        private static Task<decimal> AdvanceAsync(IDbConnection connection, IDbTransaction transaction, Guid supplierId)
            => connection.ExecuteScalarAsync<decimal>("SELECT " + AdvanceOfSupplier + " FROM Suppliers s WHERE s.Id = @supplierId", new { supplierId }, transaction);

        private static Task AddPaymentAsync(IDbConnection connection, IDbTransaction transaction, Guid expenseId, Guid? supplierId,
            string method, decimal amount, DateOnly paidOn, string? reference, string? note, Guid key, Guid userId)
            => connection.ExecuteAsync(@"
                INSERT INTO ExpensePayments (Kind, ExpenseId, SupplierId, Method, Amount, PaidOn, TransactionRef, Note, IdempotencyKey, CreatedBy)
                VALUES ('payment', @expenseId, @supplierId, @method, @amount, @paidOn::date, @reference, @note, @key, @userId)",
                new { expenseId, supplierId, method, amount, paidOn = Ds(paidOn), reference, note, key, userId }, transaction);

        /// <summary>The category with this name, made on first use.</summary>
        private static async Task<Guid> CategoryAsync(IDbConnection connection, IDbTransaction transaction, string? category)
        {
            var name = Spaces().Replace(category ?? "", " ").Trim();
            if (name.Length == 0) throw new ExpenseProblem("Choose or type a category, like Packaging or Courier.");
            if (name.Length > 60) throw new ExpenseProblem("The category can be up to 60 characters.");
            // A new category starts with a capital letter; an existing one keeps how it was first written.
            await connection.ExecuteAsync("INSERT INTO ExpenseCategories (Name) VALUES (@title) ON CONFLICT ((LOWER(Name))) DO NOTHING",
                new { title = char.ToUpper(name[0], CultureInfo.InvariantCulture) + name[1..] }, transaction);
            return await connection.ExecuteScalarAsync<Guid>("SELECT Id FROM ExpenseCategories WHERE LOWER(Name) = LOWER(@name)", new { name }, transaction);
        }

        /// <summary>The shop's day: it sells in India.</summary>
        private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddMinutes(330));

        private static string Ds(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        private static DateOnly? Day(string? text, string what)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;
            return DateOnly.TryParseExact(text.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
                ? day : throw new ExpenseProblem($"Choose a valid {what}.");
        }

        private static void CheckDay(DateOnly day, string what)
        {
            if (day > Today.AddDays(1)) throw new ExpenseProblem($"The {what} cannot be in the future.");
            if (day < Today.AddYears(-10)) throw new ExpenseProblem($"The {what} is more than ten years ago.");
        }

        private static (DateOnly From, DateOnly To) Range(string? from, string? to, int maxDays)
        {
            var today = Today;
            var end = Day(to, "end date") ?? today;
            var start = Day(from, "start date") ?? new DateOnly(end.Year, end.Month, 1);
            if (start > end) throw new ExpenseProblem("The start date is after the end date.");
            if (end.DayNumber - start.DayNumber + 1 > maxDays)
                throw new ExpenseProblem(maxDays <= 366 ? "Choose at most one year at a time." : "Choose a shorter period.");
            return (start, end);
        }

        private static decimal Money(decimal value, string what, bool allowZero = false)
        {
            if (value < 0 || (value == 0 && !allowZero)) throw new ExpenseProblem($"Enter {what} above zero.");
            if (decimal.Round(value, 2) != value) throw new ExpenseProblem($"Enter {what} with at most two decimals.");
            if (value > MaxAmount) throw new ExpenseProblem($"{char.ToUpperInvariant(what[0])}{what[1..]} is too large.");
            return value;
        }

        private static string PayMethod(string? method)
        {
            var m = (method ?? "").Trim().ToLowerInvariant();
            return Methods.Contains(m) ? m : throw new ExpenseProblem("Choose how it was paid: cash, UPI, bank transfer, card or cheque.");
        }

        private static string Reason(string? reason)
        {
            var why = (reason ?? "").Trim();
            if (why.Length < 3) throw new ExpenseProblem("Give a short reason, so others know why it was voided.");
            return Cut(why, 300);
        }

        private static string? Text(string? value, int max, string what)
        {
            var text = Clean(value);
            if (text != null && text.Length > max) throw new ExpenseProblem($"{what} can be up to {max} characters.");
            return text;
        }

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        private static string Cut(string value, int max) => value.Length <= max ? value : value[..max];
        private static string Like(string value) => value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
        private static string Rupees(decimal amount) => "₹" + amount.ToString("#,##,##0.##", CultureInfo.GetCultureInfo("en-IN"));

        [GeneratedRegex(@"\s+")]
        private static partial Regex Spaces();
        [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
        private static partial Regex EmailShape();
        [GeneratedRegex(@"^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")]
        private static partial Regex GstinShape();
    }
}
