using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Controllers;

[ApiController]
[Route("branches/{branchId:int}")]
public class ReportsController(AppDbContext db) : ControllerBase
{
    /// <summary>
    /// Daily collection report. A payment belongs to the Dhaka day of its ReceivedAt; a reversal belongs to the
    /// Dhaka day of its own ReversedAt and to the ORIGINAL payment's branch. Nothing is cached or recomputed
    /// from stored state, so a later reversal can only ever add rows to its own (later) day.
    /// </summary>
    [HttpGet("collections")]
    public async Task<IActionResult> Collections(int branchId, [FromQuery] string? date, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(date))
            return this.Validation(new() { ["date"] = ["Date is required (YYYY-MM-DD)."] });
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
            return this.Validation(new() { ["date"] = ["Date must be a valid calendar date in YYYY-MM-DD format."] });

        var branch = await db.Branches.AsNoTracking().Where(b => b.Id == branchId)
            .Select(b => new { b.Id, b.Name }).FirstOrDefaultAsync(ct);
        if (branch is null) return this.Problem(404, "Branch not found", $"Branch {branchId} does not exist.");

        var (from, to) = DhakaDay.RangeUtc(day);

        // Query 1: payments received in the range (served by ix_payments_branch_id_received_at).
        // Status is "as of the end of the report day", so a reversal made on a later day never rewrites this row.
        var payments = await db.Payments.AsNoTracking()
            .Where(p => p.BranchId == branchId && p.ReceivedAt >= from && p.ReceivedAt < to)
            .Select(p => new CollectionTransaction(
                "Payment", p.ReceiptNumber, p.StudentId, p.Student!.StudentCode, p.Student.Name, p.Amount,
                p.ReceivedAt, p.BranchId, p.Branch!.Name,
                p.Reversal != null && p.Reversal.ReversedAt < to ? "Reversed" : "Received",
                null, null))
            .ToListAsync(ct);

        // Query 2: reversals made in the range (served by ix_payment_reversals_reversed_at), joined to the payment
        // to find the original branch. Both queries are single round trips; no per-row lookups.
        var reversals = await db.PaymentReversals.AsNoTracking()
            .Where(r => r.ReversedAt >= from && r.ReversedAt < to && r.Payment!.BranchId == branchId)
            .Select(r => new CollectionTransaction(
                "Reversal", r.Payment!.ReceiptNumber, r.Payment.StudentId, r.Payment.Student!.StudentCode,
                r.Payment.Student.Name, r.Payment.Amount, r.ReversedAt, r.Payment.BranchId, r.Payment.Branch!.Name,
                "Reversed", r.Reason, r.Payment.ReceivedAt))
            .ToListAsync(ct);

        var received = payments.Sum(p => (long)p.Amount);
        var reversed = reversals.Sum(r => (long)r.Amount);
        var summary = new CollectionSummary(received, reversed, received - reversed,
            payments.Count + reversals.Count);

        var transactions = payments.Concat(reversals)
            .OrderByDescending(t => t.TransactionAt).ThenByDescending(t => t.Type, StringComparer.Ordinal)
            .ThenByDescending(t => t.ReceiptNumber, StringComparer.Ordinal)
            .ToList();

        return Ok(new CollectionReportResponse(branch.Id, branch.Name, date, DhakaDay.ZoneId, from, to, summary, transactions));
    }

    /// <summary>
    /// OUTSTANDING DUE report (not a collection report): for students admitted at this branch, grouped by program,
    /// admission-snapshot payable minus all non-reversed payments, wherever those payments were collected.
    /// </summary>
    [HttpGet("due-report")]
    public async Task<IActionResult> DueReport(int branchId, CancellationToken ct)
    {
        var branch = await db.Branches.AsNoTracking().Where(b => b.Id == branchId)
            .Select(b => new { b.Id, b.Name }).FirstOrDefaultAsync(ct);
        if (branch is null) return this.Problem(404, "Branch not found", $"Branch {branchId} does not exist.");

        // Includes students with no payments.
        var payable = await db.Students.AsNoTracking().Where(s => s.BranchId == branchId)
            .GroupBy(s => new { s.ProgramId, s.Program!.Name })
            .Select(g => new { g.Key.ProgramId, g.Key.Name, Count = g.Count(), Payable = g.Sum(s => (long)s.TotalPayable) })
            .ToListAsync(ct);

        // Payments of those students at ANY branch, excluding reversed ones.
        var paid = await db.Payments.AsNoTracking()
            .Where(p => p.Student!.BranchId == branchId && p.Reversal == null)
            .GroupBy(p => p.Student!.ProgramId)
            .Select(g => new { ProgramId = g.Key, Paid = g.Sum(p => (long)p.Amount) })
            .ToDictionaryAsync(x => x.ProgramId, x => x.Paid, ct);

        var rows = payable.OrderBy(x => x.Name).ThenBy(x => x.ProgramId)
            .Select(x =>
            {
                var p = paid.GetValueOrDefault(x.ProgramId);
                return new DueReportProgramRow(x.ProgramId, x.Name, x.Count, x.Payable, p, x.Payable - p);
            }).ToList();

        return Ok(new DueReportResponse("OutstandingDue", branch.Id, branch.Name,
            rows.Sum(r => r.TotalPayable), rows.Sum(r => r.TotalPaid), rows.Sum(r => r.OutstandingDue), rows));
    }
}
