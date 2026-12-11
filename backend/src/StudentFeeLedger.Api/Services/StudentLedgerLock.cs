using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;
using StudentFeeLedger.Api.Infrastructure.Data;

namespace StudentFeeLedger.Api.Services;

/// <summary>
/// Database-level serialisation of money movements per student. Payments and reversals for the same student
/// all take the student's row lock (SELECT ... FOR UPDATE) first, so they run one at a time even across
/// several API instances. Must be called inside a transaction; the lock is released at commit/rollback.
/// </summary>
public static class StudentLedgerLock
{
    /// <summary>Locks the student row and returns its TotalPayable, or null if the student does not exist.</summary>
    public static async Task<int?> LockStudentAsync(AppDbContext db, int studentId, CancellationToken ct)
    {
        await using var cmd = Command(db, "SELECT total_payable FROM students WHERE id = @id FOR UPDATE");
        cmd.Parameters.AddWithValue("id", studentId);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result is int v ? v : null;
    }

    /// <summary>Whole-taka total of the student's payments that have no reversal.</summary>
    public static async Task<int> PaidAsync(AppDbContext db, int studentId, CancellationToken ct)
        => (int)(await db.Payments.AsNoTracking()
            .Where(p => p.StudentId == studentId && p.Reversal == null)
            .SumAsync(p => (long?)p.Amount, ct) ?? 0L);

    /// <summary>
    /// Allocates the next receipt number for a branch: one atomic UPDATE ... RETURNING on the branch's counter row.
    /// It runs in the caller's transaction, so a rollback also rolls back the increment (no gaps), and concurrent
    /// transactions queue on the row lock (no duplicates). Returns null when the branch has no counter.
    /// </summary>
    public static async Task<string?> AllocateReceiptAsync(AppDbContext db, int branchId, CancellationToken ct)
    {
        await using var cmd = Command(db,
            "UPDATE branch_receipt_counters SET last_number = last_number + 1 WHERE branch_id = @b " +
            "RETURNING receipt_prefix, last_number");
        cmd.Parameters.AddWithValue("b", branchId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct)) return null;
        return $"{r.GetInt32(0):D3}{r.GetInt32(1):D7}";
    }

    private static NpgsqlCommand Command(AppDbContext db, string sql)
    {
        var tx = db.Database.CurrentTransaction
            ?? throw new InvalidOperationException("A transaction is required.");
        var cmd = (NpgsqlCommand)db.Database.GetDbConnection().CreateCommand();
        cmd.CommandText = sql;
        cmd.Transaction = (NpgsqlTransaction)tx.GetDbTransaction();
        return cmd;
    }
}
