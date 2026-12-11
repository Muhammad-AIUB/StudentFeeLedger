using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Controllers;

[ApiController]
public class PaymentsController(AppDbContext db) : ControllerBase
{
    /// <summary>UTC "now" cut to microseconds, the precision PostgreSQL stores, so responses equal stored values.</summary>
    private static DateTime UtcNow()
    {
        var now = DateTime.UtcNow;
        return new DateTime(now.Ticks - now.Ticks % 10, DateTimeKind.Utc);
    }

    [HttpPost("students/{studentId:int}/payments")]
    public async Task<IActionResult> Create(int studentId, CreatePaymentRequest? req, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (req?.BranchId is null) errors.Add("branchId", "BranchId is required.");

        var amount = 0;
        if (req?.Amount is null) errors.Add("amount", "Amount is required.");
        else if (req.Amount != decimal.Truncate(req.Amount.Value)) errors.Add("amount", "Amount must be a whole number of Taka.");
        else if (req.Amount <= 0) errors.Add("amount", "Amount must be greater than zero.");
        else if (req.Amount > int.MaxValue) errors.Add("amount", "Amount is too large.");
        else amount = (int)req.Amount.Value;

        var now = UtcNow();
        var receivedAt = now;
        if (req?.ReceivedAt is not null)
        {
            if (!DateTimeOffset.TryParse(req.ReceivedAt, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsed))
                errors.Add("receivedAt", "ReceivedAt must be an ISO-8601 timestamp.");
            else
            {
                receivedAt = new DateTime(parsed.UtcDateTime.Ticks - parsed.UtcDateTime.Ticks % 10, DateTimeKind.Utc);
                if (receivedAt > now) errors.Add("receivedAt", "ReceivedAt cannot be in the future.");
            }
        }
        if (errors.Count > 0) return this.Validation(errors);

        var branchId = req!.BranchId!.Value;
        if (!await db.Branches.AnyAsync(b => b.Id == branchId, ct))
            return this.Problem(404, "Branch not found", $"Branch {branchId} does not exist.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // 1. Serialise with every other payment/reversal for this student. Due is computed only after the lock.
        var payable = await StudentLedgerLock.LockStudentAsync(db, studentId, ct);
        if (payable is null)
            return this.Problem(404, "Student not found", $"Student {studentId} does not exist.");

        var due = payable.Value - await StudentLedgerLock.PaidAsync(db, studentId, ct);
        if (amount > due)
            return this.Problem(422, "Payment exceeds due", $"Amount {amount} is greater than the current due {due}.");

        // 2. Allocate the receipt number inside the same transaction as the insert.
        string? receipt;
        try { receipt = await StudentLedgerLock.AllocateReceiptAsync(db, branchId, ct); }
        catch (PostgresException ex) when (ex.SqlState == "23514")
        {
            return this.Problem(409, "Receipt range exhausted", $"Branch {branchId} has used all of its receipt numbers.");
        }
        if (receipt is null)
            return this.Problem(404, "Branch not found", $"Branch {branchId} has no receipt counter.");

        var payment = new Payment
        {
            StudentId = studentId, BranchId = branchId, ReceiptNumber = receipt, Amount = amount,
            ReceivedAt = receivedAt, CreatedAt = now,
        };
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return StatusCode(201, new CreatePaymentResponse(payment.Id, studentId, branchId, receipt, amount, receivedAt, due - amount));
    }

    [HttpPost("payments/{paymentId:int}/reversal")]
    public async Task<IActionResult> Reverse(int paymentId, ReversePaymentRequest? req, CancellationToken ct)
    {
        var reason = req?.Reason?.Trim();
        if (string.IsNullOrEmpty(reason)) return this.Validation(new() { ["reason"] = ["Reason is required."] });
        if (reason.Length > 500) return this.Validation(new() { ["reason"] = ["Reason must be at most 500 characters."] });

        // Payments are immutable, so reading the student id outside the lock is safe.
        var payment = await db.Payments.AsNoTracking().FirstOrDefaultAsync(p => p.Id == paymentId, ct);
        if (payment is null) return this.Problem(404, "Payment not found", $"Payment {paymentId} does not exist.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var payable = await StudentLedgerLock.LockStudentAsync(db, payment.StudentId, ct);
        if (payable is null) return this.Problem(404, "Student not found", $"Student {payment.StudentId} does not exist.");

        // Checked only after the lock, so two racing reversals cannot both pass.
        if (await db.PaymentReversals.AnyAsync(r => r.PaymentId == paymentId, ct))
            return this.Problem(409, "Already reversed", $"Payment {paymentId} has already been reversed.");

        var now = UtcNow();
        var reversal = new PaymentReversal { PaymentId = paymentId, Reason = reason, ReversedAt = now, CreatedAt = now };
        db.PaymentReversals.Add(reversal);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            return this.Problem(409, "Already reversed", $"Payment {paymentId} has already been reversed.");
        }
        var due = payable.Value - await StudentLedgerLock.PaidAsync(db, payment.StudentId, ct);
        await tx.CommitAsync(ct);

        return StatusCode(201, new ReversePaymentResponse(
            new ReversedPaymentInfo(payment.Id, payment.StudentId, payment.BranchId, payment.ReceiptNumber, payment.Amount, payment.ReceivedAt),
            new ReversalInfo(reversal.Id, reversal.Reason, reversal.ReversedAt), due));
    }
}
