using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Tests;

/// <summary>Daily collection and outstanding-due reports against real PostgreSQL. Timestamps are seeded directly.</summary>
public class ReportApiTests(PostgresFixture fx) : ApiTestBase(fx)
{
    private static long s_receipt;

    /// <summary>A Dhaka wall-clock time as a UTC instant (Dhaka is UTC+6).</summary>
    private static DateTime Dhaka(int y, int m, int d, int h = 0, int min = 0, int s = 0)
        => new DateTime(y, m, d, h, min, s, DateTimeKind.Utc).AddHours(-6);

    private async Task<(BranchResponse Branch, ProgramResponse Program, StudentDetailResponse Student)> Setup(int fee = 100000)
    {
        var b = await CreateBranch();
        var p = await CreateProgram(fee);
        return (b, p, await AdmitOk(b, p, [p.Courses[0].Id], 0m));
    }

    private async Task<int> Pay(int studentId, int branchId, int amount, DateTime receivedAt, DateTime? reversedAt = null, string reason = "Wrong amount")
    {
        await using var db = Fx.NewDb();
        var pay = new Payment
        {
            StudentId = studentId, BranchId = branchId, Amount = amount, ReceivedAt = receivedAt, CreatedAt = DateTime.UtcNow,
            ReceiptNumber = $"9{Interlocked.Increment(ref s_receipt):D9}",
        };
        if (reversedAt is not null)
            pay.Reversal = new PaymentReversal { Reason = reason, ReversedAt = reversedAt.Value, CreatedAt = DateTime.UtcNow };
        db.Payments.Add(pay);
        await db.SaveChangesAsync();
        return pay.Id;
    }

    private async Task<CollectionReportResponse> Report(int branchId, string date)
    {
        var r = await Client.GetAsync($"/branches/{branchId}/collections?date={date}");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<CollectionReportResponse>(Json))!;
    }

    // ---------------------------------------------------------------- validation

    [PgFact]
    public async Task Unknown_branch_returns_404()
    {
        var r = await Client.GetAsync("/branches/99999999/collections?date=2026-12-12");
        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Client.GetAsync("/branches/99999999/due-report")).StatusCode);
    }

    [PgTheory]
    [InlineData("")]
    [InlineData("not-a-date")]
    [InlineData("2026-13-01")]
    [InlineData("2026-02-30")]
    [InlineData("12-12-2026")]
    [InlineData("2026-12-12T10:00:00")]
    [InlineData("2026-1-5")]
    public async Task Invalid_or_missing_date_returns_400(string date)
    {
        var b = await CreateBranch();
        var r = await Client.GetAsync($"/branches/{b.Id}/collections?date={Uri.EscapeDataString(date)}");
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgFact]
    public async Task Missing_date_parameter_returns_400()
    {
        var b = await CreateBranch();
        Assert.Equal(HttpStatusCode.BadRequest, (await Client.GetAsync($"/branches/{b.Id}/collections")).StatusCode);
    }

    [PgFact]
    public async Task Bad_date_on_unknown_branch_is_400()
    {
        Assert.Equal(HttpStatusCode.BadRequest, (await Client.GetAsync("/branches/99999999/collections?date=zzz")).StatusCode);
    }

    // ---------------------------------------------------------------- collection report

    [PgFact]
    public async Task Empty_day_returns_zeroes_and_no_transactions()
    {
        var (b, _, _) = await Setup();
        var rep = await Report(b.Id, "2026-12-12");
        Assert.Equal(new CollectionSummary(0, 0, 0, 0), rep.Summary);
        Assert.Empty(rep.Transactions);
        Assert.Equal("Asia/Dhaka", rep.TimeZone);
        Assert.Equal(Dhaka(2026, 12, 12), rep.FromUtc);
        Assert.Equal(Dhaka(2026, 12, 13), rep.ToUtc);
    }

    [PgFact]
    public async Task Payment_appears_on_its_dhaka_received_date()
    {
        var (b, _, s) = await Setup();
        await Pay(s.Id, b.Id, 5000, Dhaka(2026, 12, 10, 14, 30));

        var on = await Report(b.Id, "2026-12-10");
        var t = Assert.Single(on.Transactions);
        Assert.Equal("Payment", t.Type);
        Assert.Equal(5000, t.Amount);
        Assert.Equal(s.StudentCode, t.StudentCode);
        Assert.Equal(s.Name, t.StudentName);
        Assert.Equal(s.Id, t.StudentId);
        Assert.Equal(b.Id, t.BranchId);
        Assert.Equal(b.Name, t.BranchName);
        Assert.Equal("Received", t.Status);
        Assert.Equal(Dhaka(2026, 12, 10, 14, 30), t.TransactionAt);
        Assert.Null(t.ReversalReason);
        Assert.Null(t.OriginalPaymentAt);

        Assert.Empty((await Report(b.Id, "2026-12-09")).Transactions);
        Assert.Empty((await Report(b.Id, "2026-12-11")).Transactions);
    }

    [PgFact]
    public async Task Reversal_appears_on_its_own_dhaka_reversal_date_with_reason_and_original_timestamp()
    {
        var (b, _, s) = await Setup();
        await Pay(s.Id, b.Id, 5000, Dhaka(2026, 12, 10, 9), Dhaka(2026, 12, 12, 16, 45), "Cheque bounced");

        var rep = await Report(b.Id, "2026-12-12");
        var t = Assert.Single(rep.Transactions);
        Assert.Equal("Reversal", t.Type);
        Assert.Equal("Reversed", t.Status);
        Assert.Equal(5000, t.Amount);
        Assert.Equal("Cheque bounced", t.ReversalReason);
        Assert.Equal(Dhaka(2026, 12, 10, 9), t.OriginalPaymentAt);
        Assert.Equal(Dhaka(2026, 12, 12, 16, 45), t.TransactionAt);
        Assert.Equal(new CollectionSummary(0, 5000, -5000, 1), rep.Summary);
    }

    [PgFact]
    public async Task Later_reversal_does_not_change_the_original_dates_report()
    {
        var (b, _, s) = await Setup();
        var payId = await Pay(s.Id, b.Id, 5000, Dhaka(2026, 12, 10, 11));
        var before = await Report(b.Id, "2026-12-10");

        // Reverse two days later.
        await using (var db = Fx.NewDb())
        {
            db.PaymentReversals.Add(new PaymentReversal { PaymentId = payId, Reason = "dup", ReversedAt = Dhaka(2026, 12, 12, 10), CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }

        var after = await Report(b.Id, "2026-12-10");
        Assert.Equal(before.Summary, after.Summary);
        Assert.Equal(new CollectionSummary(5000, 0, 5000, 1), after.Summary);
        var t = Assert.Single(after.Transactions);
        Assert.Equal("Payment", t.Type);
        Assert.Equal("Received", t.Status); // stays as it was on that day
        Assert.Equal(before.Transactions[0], t);

        var dec12 = await Report(b.Id, "2026-12-12");
        Assert.Equal(new CollectionSummary(0, 5000, -5000, 1), dec12.Summary);
        await using var chk = Fx.NewDb();
        Assert.Equal(5000, (await chk.Payments.SingleAsync(p => p.Id == payId)).Amount); // original untouched
    }

    [PgFact]
    public async Task Same_day_payment_and_reversal_appear_as_two_rows_and_net_to_zero()
    {
        var (b, _, s) = await Setup();
        await Pay(s.Id, b.Id, 3000, Dhaka(2026, 12, 12, 9), Dhaka(2026, 12, 12, 11));
        var rep = await Report(b.Id, "2026-12-12");
        Assert.Equal(new CollectionSummary(3000, 3000, 0, 2), rep.Summary);
        Assert.Equal(["Reversal", "Payment"], rep.Transactions.Select(t => t.Type)); // newest first
        Assert.Equal("Reversed", rep.Transactions.Single(t => t.Type == "Payment").Status);
    }

    [PgFact]
    public async Task Reversal_is_reported_under_the_original_payments_branch()
    {
        var (admission, _, s) = await Setup();
        var cashier = await CreateBranch();
        await Pay(s.Id, cashier.Id, 4000, Dhaka(2026, 12, 10, 10), Dhaka(2026, 12, 11, 10));

        var cashierRep = await Report(cashier.Id, "2026-12-11");
        var t = Assert.Single(cashierRep.Transactions);
        Assert.Equal("Reversal", t.Type);
        Assert.Equal(cashier.Id, t.BranchId);
        Assert.Equal(cashier.Name, t.BranchName);
        Assert.Empty((await Report(admission.Id, "2026-12-11")).Transactions);
        Assert.Empty((await Report(admission.Id, "2026-12-10")).Transactions);
    }

    [PgFact]
    public async Task Payments_from_another_branch_do_not_appear()
    {
        var (b1, _, s1) = await Setup();
        var (b2, _, s2) = await Setup();
        await Pay(s1.Id, b1.Id, 1000, Dhaka(2026, 12, 12, 10));
        await Pay(s2.Id, b2.Id, 7000, Dhaka(2026, 12, 12, 10), Dhaka(2026, 12, 12, 12));

        var r1 = await Report(b1.Id, "2026-12-12");
        Assert.Equal(new CollectionSummary(1000, 0, 1000, 1), r1.Summary);
        Assert.All(r1.Transactions, t => Assert.Equal(b1.Id, t.BranchId));
        var r2 = await Report(b2.Id, "2026-12-12");
        Assert.Equal(new CollectionSummary(7000, 7000, 0, 2), r2.Summary);
    }

    [PgFact]
    public async Task Multiple_payments_and_reversals_give_correct_totals_net_and_count()
    {
        var (b, _, s) = await Setup(1_000_000);
        await Pay(s.Id, b.Id, 1000, Dhaka(2026, 12, 12, 8));
        await Pay(s.Id, b.Id, 2000, Dhaka(2026, 12, 12, 9));
        await Pay(s.Id, b.Id, 3500, Dhaka(2026, 12, 12, 10), Dhaka(2026, 12, 12, 18)); // reversed same day
        await Pay(s.Id, b.Id, 4000, Dhaka(2026, 12, 9, 10), Dhaka(2026, 12, 12, 13));  // earlier payment, reversed today
        await Pay(s.Id, b.Id, 900, Dhaka(2026, 12, 9, 10), Dhaka(2026, 12, 13, 1));    // reversed tomorrow: not in today
        await Pay(s.Id, b.Id, 600, Dhaka(2026, 12, 13, 9));                            // tomorrow

        var rep = await Report(b.Id, "2026-12-12");
        Assert.Equal(1000 + 2000 + 3500, rep.Summary.TotalPaymentsReceived);
        Assert.Equal(3500 + 4000, rep.Summary.TotalReversed);
        Assert.Equal(6500 - 7500, rep.Summary.NetCollection);
        Assert.Equal(3 + 2, rep.Summary.TransactionCount);
        Assert.Equal(5, rep.Transactions.Count);
        Assert.Equal(rep.Transactions.OrderByDescending(t => t.TransactionAt).Select(t => t.TransactionAt), rep.Transactions.Select(t => t.TransactionAt));
        Assert.Equal(rep.Summary.NetCollection,
            rep.Transactions.Where(t => t.Type == "Payment").Sum(t => (long)t.Amount) - rep.Transactions.Where(t => t.Type == "Reversal").Sum(t => (long)t.Amount));
    }

    [PgFact]
    public async Task Near_midnight_timestamps_belong_to_the_correct_dhaka_date()
    {
        var (b, _, s) = await Setup(1_000_000);
        await Pay(s.Id, b.Id, 1, Dhaka(2026, 12, 11, 23, 59, 59));   // 17:59:59Z on the 11th -> Dec 11
        await Pay(s.Id, b.Id, 2, Dhaka(2026, 12, 12, 0, 0, 0));      // 18:00:00Z on the 11th -> Dec 12 (UTC date is still the 11th)
        await Pay(s.Id, b.Id, 4, Dhaka(2026, 12, 12, 0, 20));        // spec example
        await Pay(s.Id, b.Id, 8, Dhaka(2026, 12, 12, 23, 59, 59));
        await Pay(s.Id, b.Id, 16, Dhaka(2026, 12, 13, 0, 0, 0));     // exactly next midnight -> Dec 13
        // 00:00 UTC on the 12th is 06:00 Dhaka: Dec 12, not Dec 11.
        await Pay(s.Id, b.Id, 32, new DateTime(2026, 12, 12, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(1, (await Report(b.Id, "2026-12-11")).Summary.TotalPaymentsReceived);
        var d12 = await Report(b.Id, "2026-12-12");
        Assert.Equal(2 + 4 + 8 + 32, d12.Summary.TotalPaymentsReceived);
        Assert.Equal(4, d12.Summary.TransactionCount);
        Assert.Equal(16, (await Report(b.Id, "2026-12-13")).Summary.TotalPaymentsReceived);
    }

    [PgFact]
    public async Task Near_midnight_reversals_belong_to_the_correct_dhaka_date()
    {
        var (b, _, s) = await Setup();
        await Pay(s.Id, b.Id, 100, Dhaka(2026, 12, 1, 10), Dhaka(2026, 12, 12, 0, 0, 1));
        Assert.Equal(0, (await Report(b.Id, "2026-12-11")).Summary.TransactionCount);
        Assert.Equal(100, (await Report(b.Id, "2026-12-12")).Summary.TotalReversed);
    }

    [PgFact]
    public async Task Report_is_identical_when_the_database_session_timezone_differs()
    {
        var (b, _, s) = await Setup();
        await Pay(s.Id, b.Id, 250, Dhaka(2026, 12, 12, 0, 20));
        await Pay(s.Id, b.Id, 750, Dhaka(2026, 12, 11, 23, 50), Dhaka(2026, 12, 12, 0, 5));
        var baseline = await Report(b.Id, "2026-12-12");

        var dbName = new NpgsqlConnectionStringBuilder(Fx.ConnectionString).Database!;
        async Task SetTz(string tz)
        {
            await using var admin = new NpgsqlConnection(PostgresFixture.AdminConnection);
            await admin.OpenAsync();
            await using var cmd = new NpgsqlCommand($"ALTER DATABASE \"{dbName}\" SET timezone TO '{tz}'", admin);
            await cmd.ExecuteNonQueryAsync();
            NpgsqlConnection.ClearAllPools(); // force new sessions to pick up the setting
        }
        try
        {
            foreach (var tz in new[] { "America/Los_Angeles", "Pacific/Kiritimati", "UTC" })
            {
                await SetTz(tz);
                var rep = await Report(b.Id, "2026-12-12");
                Assert.Equal(baseline.Summary, rep.Summary);
                Assert.Equal(baseline.Transactions, rep.Transactions);
            }
        }
        finally { await SetTz("UTC"); }
        Assert.Equal(new CollectionSummary(250, 750, -500, 2), baseline.Summary);
    }

    [Theory]
    [InlineData("2026-12-12", 2026, 12, 11, 18)]
    [InlineData("2026-01-01", 2025, 12, 31, 18)]
    [InlineData("2026-03-01", 2026, 2, 28, 18)]
    [InlineData("2028-03-01", 2028, 2, 29, 18)]
    public void Dhaka_day_range_is_utc_plus_six_and_24_hours(string date, int y, int m, int d, int h)
    {
        var (from, to) = DhakaDay.RangeUtc(DateOnly.ParseExact(date, "yyyy-MM-dd"));
        Assert.Equal(new DateTime(y, m, d, h, 0, 0, DateTimeKind.Utc), from);
        Assert.Equal(DateTimeKind.Utc, from.Kind);
        Assert.Equal(TimeSpan.FromHours(24), to - from);
    }

    // ---------------------------------------------------------------- due report

    private async Task<DueReportResponse> Due(int branchId)
    {
        var r = await Client.GetAsync($"/branches/{branchId}/due-report");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<DueReportResponse>(Json))!;
    }

    [PgFact]
    public async Task Due_report_with_no_students_is_empty()
    {
        var b = await CreateBranch();
        var rep = await Due(b.Id);
        Assert.Equal("OutstandingDue", rep.ReportType);
        Assert.Empty(rep.Programs);
        Assert.Equal(0, rep.TotalOutstandingDue);
    }

    [PgFact]
    public async Task Due_report_counts_students_without_payments_and_partial_payments_grouped_by_program()
    {
        var b = await CreateBranch();
        var p1 = await CreateProgram(10000);
        var p2 = await CreateProgram(6000);
        await AdmitOk(b, p1, [p1.Courses[0].Id], 0m);              // 10000, unpaid
        var c = await AdmitOk(b, p1, [p1.Courses[0].Id], 10m);     // 9000, partially paid
        var d = await AdmitOk(b, p2, [p2.Courses[0].Id], 0m);      // 6000, fully paid
        await Pay(c.Id, b.Id, 2500, DateTime.UtcNow.AddHours(-1));
        await Pay(d.Id, b.Id, 6000, DateTime.UtcNow.AddHours(-1));

        var rep = await Due(b.Id);
        var r1 = rep.Programs.Single(r => r.ProgramId == p1.Id);
        Assert.Equal((2, 19000L, 2500L, 16500L), (r1.StudentCount, r1.TotalPayable, r1.TotalPaid, r1.OutstandingDue));
        Assert.Equal(p1.Name, r1.ProgramName);
        var r2 = rep.Programs.Single(r => r.ProgramId == p2.Id);
        Assert.Equal((1, 6000L, 6000L, 0L), (r2.StudentCount, r2.TotalPayable, r2.TotalPaid, r2.OutstandingDue));
        Assert.Equal(16500, rep.TotalOutstandingDue);
        Assert.Equal(25000, rep.TotalPayable);
        Assert.Equal(8500, rep.TotalPaid);
    }

    [PgFact]
    public async Task Due_report_excludes_reversed_payments_from_paid_totals()
    {
        var (b, p, s) = await Setup(10000);
        await Pay(s.Id, b.Id, 4000, DateTime.UtcNow.AddHours(-3), DateTime.UtcNow.AddHours(-2));
        await Pay(s.Id, b.Id, 1000, DateTime.UtcNow.AddHours(-3));
        var row = Assert.Single((await Due(b.Id)).Programs);
        Assert.Equal((10000L, 1000L, 9000L), (row.TotalPayable, row.TotalPaid, row.OutstandingDue));
        Assert.Equal(p.Id, row.ProgramId);
    }

    [PgFact]
    public async Task Due_report_uses_payments_made_at_other_branches_and_ignores_other_branches_students()
    {
        var (admission, _, s) = await Setup(10000);
        var cashier = await CreateBranch();
        var (other, _, otherStudent) = await Setup(5000);
        var at = DateTime.UtcNow.AddHours(-1);
        await Pay(s.Id, cashier.Id, 3000, at); // collected elsewhere, still reduces due
        await Pay(otherStudent.Id, admission.Id, 5000, DateTime.UtcNow.AddHours(-1)); // other branch's student paid here

        var rep = await Due(admission.Id);
        var row = Assert.Single(rep.Programs);
        Assert.Equal((1, 10000L, 3000L, 7000L), (row.StudentCount, row.TotalPayable, row.TotalPaid, row.OutstandingDue));

        // The cashier branch admitted nobody, so it has no outstanding due; the other branch's student is fully paid.
        Assert.Empty((await Due(cashier.Id)).Programs);
        Assert.Equal(0, (await Due(other.Id)).TotalOutstandingDue);

        // And collection reports still follow where the money was received.
        Assert.Equal(3000, (await Report(cashier.Id, at.AddHours(6).ToString("yyyy-MM-dd"))).Summary.TotalPaymentsReceived);
    }
}
