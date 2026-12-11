using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using StudentFeeLedger.Api.Configuration;
using Npgsql;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Infrastructure.Data;

namespace StudentFeeLedger.Api.Tests;

/// <summary>Payment, receipt allocation, concurrency and reversal against real PostgreSQL and two app instances.</summary>
public class PaymentApiTests(PostgresFixture fx) : ApiTestBase(fx)
{
    private HttpClient A => Fx.InstanceA.CreateClient();
    private HttpClient B => Fx.InstanceB.CreateClient();

    private static Task<HttpResponseMessage> Pay(HttpClient c, int studentId, int branchId, object amount, string? receivedAt = null)
        => c.PostAsJsonAsync($"/students/{studentId}/payments", receivedAt is null
            ? new { branchId, amount } : (object)new { branchId, amount, receivedAt });

    private async Task<CreatePaymentResponse> PayOk(int studentId, int branchId, int amount, HttpClient? c = null)
    {
        var r = await Pay(c ?? Client, studentId, branchId, amount);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))!;
    }

    private static Task<HttpResponseMessage> Reverse(HttpClient c, int paymentId, string? reason = "Wrong amount")
        => c.PostAsJsonAsync($"/payments/{paymentId}/reversal", new { reason });

    private async Task<(BranchResponse Branch, StudentDetailResponse Student)> Setup(int fee = 10000)
    {
        var b = await CreateBranch();
        var p = await CreateProgram(fee);
        return (b, await AdmitOk(b, p, [p.Courses[0].Id], 0m));
    }

    private async Task<int> PrefixOf(int branchId)
    {
        await using var db = Fx.NewDb();
        return await db.BranchReceiptCounters.Where(c => c.BranchId == branchId).Select(c => c.ReceiptPrefix).SingleAsync();
    }

    // ---------------------------------------------------------------- payment

    [PgFact]
    public async Task Successful_payment_generates_a_valid_10_digit_receipt()
    {
        var (b, s) = await Setup();
        var r = await Pay(Client, s.Id, b.Id, 2500);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var p = (await r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))!;
        Assert.Matches(new Regex("^[0-9]{10}$"), p.ReceiptNumber);
        Assert.Equal($"{await PrefixOf(b.Id):D3}0000001", p.ReceiptNumber);
        Assert.True(p.PaymentId > 0);
        Assert.Equal(s.Id, p.StudentId);
        Assert.Equal(2500, p.Amount);
        Assert.Equal(DateTimeKind.Utc, p.ReceivedAt.Kind);
    }

    [PgFact]
    public async Task Payment_uses_the_cashiers_selected_branch_not_the_admission_branch()
    {
        var (admission, s) = await Setup();
        var cashier = await CreateBranch();
        var p = await PayOk(s.Id, cashier.Id, 1000);
        Assert.Equal(cashier.Id, p.BranchId);
        Assert.StartsWith($"{await PrefixOf(cashier.Id):D3}", p.ReceiptNumber);
        Assert.NotEqual(await PrefixOf(admission.Id), await PrefixOf(cashier.Id));
        await using var db = Fx.NewDb();
        Assert.Equal(cashier.Id, (await db.Payments.SingleAsync(x => x.Id == p.PaymentId)).BranchId);
    }

    [PgFact]
    public async Task Payment_reduces_due_correctly()
    {
        var (b, s) = await Setup(10000);
        var p1 = await PayOk(s.Id, b.Id, 4000);
        Assert.Equal(6000, p1.RemainingDue);
        var p2 = await PayOk(s.Id, b.Id, 6000);
        Assert.Equal(0, p2.RemainingDue);
        var d = await GetStudent(s.Id);
        Assert.Equal(10000, d.TotalPaid);
        Assert.Equal(0, d.Due);
    }

    [PgFact]
    public async Task Overpayment_returns_422_and_records_nothing()
    {
        var (b, s) = await Setup(10000);
        await PayOk(s.Id, b.Id, 9000);
        var r = await Pay(Client, s.Id, b.Id, 1001);
        Assert.Equal((HttpStatusCode)422, r.StatusCode);
        Assert.Equal(9000, (await GetStudent(s.Id)).TotalPaid);
    }

    [PgTheory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(-500)]
    public async Task Zero_and_negative_amounts_are_rejected(int amount)
    {
        var (b, s) = await Setup();
        Assert.Equal(HttpStatusCode.BadRequest, (await Pay(Client, s.Id, b.Id, amount)).StatusCode);
        Assert.Empty((await GetStudent(s.Id)).Payments);
    }

    [PgTheory]
    [InlineData("100.5")]
    [InlineData("0.01")]
    [InlineData("99.999")]
    public async Task Fractional_amounts_are_rejected(string amount)
    {
        var (b, s) = await Setup();
        var r = await PostRaw(Client, $"/students/{s.Id}/payments", $$"""{"branchId":{{b.Id}},"amount":{{amount}}}""");
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Empty((await GetStudent(s.Id)).Payments);
    }

    [PgTheory]
    [InlineData("""{"branchId":1}""")]
    [InlineData("""{"amount":100}""")]
    [InlineData("""{"branchId":1,"amount":"abc"}""")]
    [InlineData("""{"branchId":1,"amount":99999999999}""")]
    [InlineData("{ broken")]
    public async Task Malformed_payment_requests_return_400(string body)
    {
        var (_, s) = await Setup();
        Assert.Equal(HttpStatusCode.BadRequest, (await PostRaw(Client, $"/students/{s.Id}/payments", body)).StatusCode);
    }

    [PgFact]
    public async Task Unknown_student_and_unknown_branch_return_404()
    {
        var (b, s) = await Setup();
        Assert.Equal(HttpStatusCode.NotFound, (await Pay(Client, 2147000000, b.Id, 100)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Pay(Client, s.Id, 2147000000, 100)).StatusCode);
    }

    [PgFact]
    public async Task Future_receivedAt_is_rejected_and_past_is_accepted()
    {
        var (b, s) = await Setup();
        var future = DateTimeOffset.UtcNow.AddMinutes(5).ToString("o");
        Assert.Equal(HttpStatusCode.BadRequest, (await Pay(Client, s.Id, b.Id, 100, future)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Pay(Client, s.Id, b.Id, 100, "not-a-date")).StatusCode);
        Assert.Empty((await GetStudent(s.Id)).Payments);

        var past = DateTimeOffset.UtcNow.AddDays(-2);
        var r = await Pay(Client, s.Id, b.Id, 100, past.ToString("o"));
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var p = (await r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))!;
        Assert.True((p.ReceivedAt - past.UtcDateTime).Duration() < TimeSpan.FromMilliseconds(1));
    }

    [PgFact]
    public async Task Offset_timestamps_are_converted_to_utc()
    {
        var (b, s) = await Setup();
        var r = await Pay(Client, s.Id, b.Id, 100, "2026-01-10T18:00:00+06:00");
        var p = (await r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))!;
        Assert.Equal(new DateTime(2026, 1, 10, 12, 0, 0, DateTimeKind.Utc), p.ReceivedAt);
    }

    [PgFact]
    public async Task Omitted_receivedAt_uses_current_utc_time()
    {
        var (b, s) = await Setup();
        var before = DateTime.UtcNow.AddMilliseconds(-1);
        var p = await PayOk(s.Id, b.Id, 100);
        var after = DateTime.UtcNow.AddMilliseconds(1);
        Assert.InRange(p.ReceivedAt, before, after);
        await using var db = Fx.NewDb();
        Assert.Equal(p.ReceivedAt, (await db.Payments.SingleAsync(x => x.Id == p.PaymentId)).ReceivedAt);
    }

    // ------------------------------------------------------- receipt allocation

    [PgFact]
    public async Task Receipts_are_sequential_within_a_branch()
    {
        var (b, s) = await Setup();
        var prefix = await PrefixOf(b.Id);
        var numbers = new List<string>();
        for (var i = 0; i < 5; i++) numbers.Add((await PayOk(s.Id, b.Id, 100)).ReceiptNumber);
        Assert.Equal(Enumerable.Range(1, 5).Select(n => $"{prefix:D3}{n:D7}").ToArray(), numbers.ToArray());
    }

    [PgFact]
    public async Task Different_branches_have_different_prefixes_and_independent_sequences()
    {
        var b1 = await CreateBranch();
        var b2 = await CreateBranch();
        var p = await CreateProgram(10000);
        var s = await AdmitOk(b1, p, [p.Courses[0].Id], 0m);
        var r1 = await PayOk(s.Id, b1.Id, 100);
        var r2 = await PayOk(s.Id, b2.Id, 100);
        Assert.NotEqual(r1.ReceiptNumber[..3], r2.ReceiptNumber[..3]);
        Assert.EndsWith("0000001", r1.ReceiptNumber);
        Assert.EndsWith("0000001", r2.ReceiptNumber);

        await using var db = Fx.NewDb();
        var prefixes = await db.BranchReceiptCounters.Select(c => c.ReceiptPrefix).ToListAsync();
        Assert.Equal(prefixes.Count, prefixes.Distinct().Count());
        Assert.All(prefixes, x => Assert.InRange(x, 100, 999));
    }

    [PgFact]
    public async Task Duplicate_prefix_is_rejected_by_the_database()
    {
        var b1 = await CreateBranch();
        var b2 = await CreateBranch();
        await using var db = Fx.NewDb();
        var ex = await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync(
            "UPDATE branch_receipt_counters SET receipt_prefix = (SELECT receipt_prefix FROM branch_receipt_counters WHERE branch_id = {0}) WHERE branch_id = {1}",
            b1.Id, b2.Id));
        Assert.Equal("23505", ex.SqlState);
    }

    [PgFact]
    public async Task Reversed_receipts_are_never_reused()
    {
        var (b, s) = await Setup();
        var first = await PayOk(s.Id, b.Id, 1000);
        Assert.Equal(HttpStatusCode.Created, (await Reverse(Client, first.PaymentId)).StatusCode);
        var second = await PayOk(s.Id, b.Id, 1000);
        Assert.NotEqual(first.ReceiptNumber, second.ReceiptNumber);
        Assert.Equal(long.Parse(first.ReceiptNumber) + 1, long.Parse(second.ReceiptNumber));
        await using var db = Fx.NewDb();
        Assert.Equal(2, await db.Payments.CountAsync(p => p.StudentId == s.Id));
    }

    [PgFact]
    public async Task Failed_payments_do_not_consume_a_receipt_number()
    {
        var (b, s) = await Setup(20000);
        var first = await PayOk(s.Id, b.Id, 100);

        // Rejected before allocation (overpayment) and rejected by validation.
        Assert.Equal((HttpStatusCode)422, (await Pay(Client, s.Id, b.Id, 50000)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Pay(Client, s.Id, b.Id, 0)).StatusCode);

        // Fails AFTER the counter was incremented, inside the transaction (test trigger on amount 7777).
        var failed = false;
        try { failed = (await Pay(Client, s.Id, b.Id, 7777)).StatusCode == HttpStatusCode.InternalServerError; }
        catch (Exception) { failed = true; }
        Assert.True(failed, "the forced failure should surface as a 500/exception");

        await using (var db = Fx.NewDb())
            Assert.Equal(first.ReceiptNumber[3..], $"{await db.BranchReceiptCounters.Where(c => c.BranchId == b.Id).Select(c => c.LastNumber).SingleAsync():D7}");

        var next = await PayOk(s.Id, b.Id, 100);
        Assert.Equal(long.Parse(first.ReceiptNumber) + 1, long.Parse(next.ReceiptNumber));
    }

    [PgFact]
    public async Task Exhausted_receipt_range_returns_409_and_rolls_back()
    {
        var (b, s) = await Setup();
        await using (var db = Fx.NewDb())
            await db.Database.ExecuteSqlRawAsync("UPDATE branch_receipt_counters SET last_number = 9999999 WHERE branch_id = {0}", b.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await Pay(Client, s.Id, b.Id, 100)).StatusCode);
        Assert.Empty((await GetStudent(s.Id)).Payments);
    }

    [PgFact]
    public async Task Receipt_numbers_in_the_database_must_be_10_digits()
    {
        var (b, s) = await Setup();
        await using var db = Fx.NewDb();
        var ex = await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync(
            "INSERT INTO payments (student_id, branch_id, receipt_number, amount, received_at) VALUES ({0}, {1}, '123', 10, now())", s.Id, b.Id));
        Assert.Equal("23514", ex.SqlState);
    }

    // ------------------------------------------------------------ concurrency

    [PgFact]
    public async Task Concurrent_payments_never_generate_duplicate_receipts()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(100000);
        var students = new List<StudentDetailResponse>();
        for (var i = 0; i < 8; i++) students.Add(await AdmitOk(b, p, [p.Courses[0].Id], 0m));
        var a = A;
        var c = B;

        var tasks = Enumerable.Range(0, 80).Select(i => Pay(i % 2 == 0 ? a : c, students[i % students.Count].Id, b.Id, 10));
        var results = await Task.WhenAll(tasks);
        Assert.All(results, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var receipts = (await Task.WhenAll(results.Select(r => r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))))
            .Select(x => x!.ReceiptNumber).ToList();

        Assert.Equal(80, receipts.Distinct().Count());
        // Gapless: exactly 1..80 under the branch prefix.
        var prefix = await PrefixOf(b.Id);
        Assert.Equal(Enumerable.Range(1, 80).Select(n => $"{prefix:D3}{n:D7}").ToArray(), receipts.Order().ToArray());
    }

    [PgFact]
    public async Task Concurrent_requests_across_two_instances_for_two_branches_stay_safe()
    {
        var b1 = await CreateBranch();
        var b2 = await CreateBranch();
        var p = await CreateProgram(100000);
        var s1 = await AdmitOk(b1, p, [p.Courses[0].Id], 0m);
        var s2 = await AdmitOk(b2, p, [p.Courses[0].Id], 0m);

        var tasks = Enumerable.Range(0, 60).Select(i =>
        {
            var client = i % 2 == 0 ? A : B;
            var (stu, br) = i % 3 == 0 ? (s1, b2) : (s2, b1);
            return Pay(client, stu.Id, br.Id, 10);
        });
        var results = await Task.WhenAll(tasks);
        Assert.All(results, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        var receipts = (await Task.WhenAll(results.Select(r => r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json)))).Select(x => x!.ReceiptNumber).ToList();
        Assert.Equal(60, receipts.Distinct().Count());
        foreach (var br in new[] { b1, b2 })
        {
            var prefix = $"{await PrefixOf(br.Id):D3}";
            var mine = receipts.Where(r => r.StartsWith(prefix)).Order().ToList();
            Assert.Equal(Enumerable.Range(1, mine.Count).Select(n => $"{prefix}{n:D7}").ToArray(), mine.ToArray());
        }
    }

    [PgFact]
    public async Task Two_concurrent_payments_that_each_fit_the_due_do_not_overpay()
    {
        for (var round = 0; round < 5; round++)
        {
            var (b, s) = await Setup(1000);
            var tasks = Enumerable.Range(0, 10).Select(i => Pay(i % 2 == 0 ? A : B, s.Id, b.Id, 600));
            var results = await Task.WhenAll(tasks);
            Assert.Equal(1, results.Count(r => r.StatusCode == HttpStatusCode.Created));
            Assert.Equal(9, results.Count(r => r.StatusCode == (HttpStatusCode)422));
            var d = await GetStudent(s.Id);
            Assert.Equal(600, d.TotalPaid);
            Assert.Equal(400, d.Due);
        }
    }

    [PgFact]
    public async Task Concurrent_payment_and_reversal_for_the_same_student_stay_consistent()
    {
        for (var round = 0; round < 10; round++)
        {
            var (b, s) = await Setup(1000);
            var first = await PayOk(s.Id, b.Id, 1000); // due is now 0
            var rev = Reverse(A, first.PaymentId);
            var pay = Pay(B, s.Id, b.Id, 1000);
            await Task.WhenAll(rev, pay);

            Assert.Equal(HttpStatusCode.Created, rev.Result.StatusCode);
            var d = await GetStudent(s.Id);
            Assert.InRange(d.TotalPaid, 0, 1000);
            Assert.Equal(1000 - d.TotalPaid, d.Due);                        // never overpaid
            if (pay.Result.StatusCode == HttpStatusCode.Created) Assert.Equal(1000, d.TotalPaid);   // reversal won the lock
            else { Assert.Equal((HttpStatusCode)422, pay.Result.StatusCode); Assert.Equal(0, d.TotalPaid); } // payment saw due 0
        }
    }

    [PgFact]
    public async Task Many_cashiers_on_one_student_never_produce_duplicate_receipts_or_overpay()
    {
        var (b, s) = await Setup(1000);
        var tasks = Enumerable.Range(0, 40).Select(i => Pay(i % 2 == 0 ? A : B, s.Id, b.Id, 100));
        var results = await Task.WhenAll(tasks);
        Assert.Equal(10, results.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(30, results.Count(r => r.StatusCode == (HttpStatusCode)422));
        var receipts = (await Task.WhenAll(results.Where(r => r.IsSuccessStatusCode).Select(r => r.Content.ReadFromJsonAsync<CreatePaymentResponse>(Json))))
            .Select(x => x!.ReceiptNumber).ToList();
        Assert.Equal(10, receipts.Distinct().Count());
        Assert.Equal(0, (await GetStudent(s.Id)).Due);
    }

    [PgFact]
    public async Task Concurrent_reversals_of_one_payment_succeed_exactly_once()
    {
        var (b, s) = await Setup();
        var p = await PayOk(s.Id, b.Id, 1000);
        var results = await Task.WhenAll(Enumerable.Range(0, 10).Select(i => Reverse(i % 2 == 0 ? A : B, p.PaymentId)));
        Assert.Equal(1, results.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(9, results.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    // --------------------------------------------------------------- reversal

    [PgFact]
    public async Task Successful_reversal_restores_due()
    {
        var (b, s) = await Setup(10000);
        var p1 = await PayOk(s.Id, b.Id, 3000);
        await PayOk(s.Id, b.Id, 2000);
        var r = await Reverse(Client, p1.PaymentId, "  Entered twice  ");
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var body = (await r.Content.ReadFromJsonAsync<ReversePaymentResponse>(Json))!;
        Assert.Equal(8000, body.RemainingDue);
        Assert.Equal("Entered twice", body.Reversal.Reason);
        Assert.Equal(p1.PaymentId, body.Payment.PaymentId);
        Assert.Equal(p1.ReceiptNumber, body.Payment.ReceiptNumber);
        var d = await GetStudent(s.Id);
        Assert.Equal(2000, d.TotalPaid);
        Assert.Equal(8000, d.Due);
    }

    [PgFact]
    public async Task Reversal_leaves_the_original_payment_unchanged_and_stores_a_utc_timestamp()
    {
        var (b, s) = await Setup();
        var p = await PayOk(s.Id, b.Id, 1000);
        var before = DateTime.UtcNow.AddMilliseconds(-1);
        var r = await Reverse(Client, p.PaymentId);
        var after = DateTime.UtcNow.AddMilliseconds(1);
        var body = (await r.Content.ReadFromJsonAsync<ReversePaymentResponse>(Json))!;
        Assert.InRange(body.Reversal.ReversedAt, before, after);
        Assert.Equal(DateTimeKind.Utc, body.Reversal.ReversedAt.Kind);

        await using var db = Fx.NewDb();
        var row = await db.Payments.AsNoTracking().Include(x => x.Reversal).SingleAsync(x => x.Id == p.PaymentId);
        Assert.Equal(p.ReceiptNumber, row.ReceiptNumber);
        Assert.Equal(p.Amount, row.Amount);
        Assert.Equal(p.BranchId, row.BranchId);
        Assert.Equal(p.ReceivedAt, row.ReceivedAt);
        Assert.Equal(body.Reversal.ReversedAt, row.Reversal!.ReversedAt);
        Assert.Equal(1, await db.Payments.CountAsync(x => x.StudentId == s.Id));
    }

    [PgFact]
    public async Task Second_reversal_returns_409()
    {
        var (b, s) = await Setup();
        var p = await PayOk(s.Id, b.Id, 1000);
        Assert.Equal(HttpStatusCode.Created, (await Reverse(Client, p.PaymentId)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await Reverse(Client, p.PaymentId, "again")).StatusCode);
        await using var db = Fx.NewDb();
        Assert.Equal(1, await db.PaymentReversals.CountAsync(x => x.PaymentId == p.PaymentId));
    }

    [PgFact]
    public async Task Reversing_a_missing_payment_returns_404()
        => Assert.Equal(HttpStatusCode.NotFound, (await Reverse(Client, 2147000000)).StatusCode);

    [PgTheory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Blank_reversal_reason_is_rejected(string? reason)
    {
        var (b, s) = await Setup();
        var p = await PayOk(s.Id, b.Id, 1000);
        Assert.Equal(HttpStatusCode.BadRequest, (await Reverse(Client, p.PaymentId, reason)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PostRaw(Client, $"/payments/{p.PaymentId}/reversal", "{}")).StatusCode);
        Assert.Equal(1000, (await GetStudent(s.Id)).TotalPaid);
    }

    [PgFact]
    public async Task Reversal_keeps_the_original_payment_branch()
    {
        var (admission, s) = await Setup();
        var cashier = await CreateBranch();
        var p = await PayOk(s.Id, cashier.Id, 1000);
        var body = (await (await Reverse(Client, p.PaymentId)).Content.ReadFromJsonAsync<ReversePaymentResponse>(Json))!;
        Assert.Equal(cashier.Id, body.Payment.BranchId);
        Assert.NotEqual(admission.Id, body.Payment.BranchId);
        await using var db = Fx.NewDb();
        Assert.Equal(cashier.Id, (await db.Payments.SingleAsync(x => x.Id == p.PaymentId)).BranchId);
    }

    [PgFact]
    public async Task Payment_rows_stay_append_only_at_the_database()
    {
        var (b, s) = await Setup();
        var p = await PayOk(s.Id, b.Id, 1000);
        await Reverse(Client, p.PaymentId);
        await using var db = Fx.NewDb();
        await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync("UPDATE payments SET amount = 1 WHERE id = {0}", p.PaymentId));
        await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync("DELETE FROM payment_reversals WHERE payment_id = {0}", p.PaymentId));
    }

    // -------------------------------------------------------------- migration

    [PgFact]
    public async Task Migration_backfills_unique_prefixes_for_existing_branches_and_rolls_back()
    {
        var name = "sfl_mig_" + Guid.NewGuid().ToString("N")[..10];
        await using (var admin = new NpgsqlConnection(PostgresFixture.AdminConnection))
        {
            await admin.OpenAsync();
            await new NpgsqlCommand($"CREATE DATABASE \"{name}\"", admin).ExecuteNonQueryAsync();
        }
        var cs = new NpgsqlConnectionStringBuilder(PostgresFixture.AdminConnection) { Database = name, Pooling = false }.ConnectionString;
        try
        {
            var options = new DbContextOptionsBuilder<AppDbContext>().UseStudentFeeLedgerNpgsql(cs).Options;
            await using var db = new AppDbContext(options);
            var migrator = db.GetService<Microsoft.EntityFrameworkCore.Migrations.IMigrator>();
            await migrator.MigrateAsync("20261211194951_InitialCreate");

            // Pre-existing data from before the prefix column: two branches (one without a counter row), one student, one payment.
            await db.Database.ExecuteSqlRawAsync("""
                INSERT INTO branches (name, code, city) VALUES ('Old A','OA','Dhaka'), ('Old B','OB','Dhaka');
                INSERT INTO branch_receipt_counters (branch_id, last_number) SELECT id, 0 FROM branches WHERE code = 'OA';
                INSERT INTO programs (name) VALUES ('P');
                INSERT INTO students (student_code, name, mobile, branch_id, program_id, discount_percent, total_fee, total_discount, total_payable)
                  SELECT 'S1','S','01711111111', b.id, p.id, 0, 100, 0, 100 FROM branches b, programs p WHERE b.code = 'OA';
                INSERT INTO payments (student_id, branch_id, receipt_number, amount, received_at)
                  SELECT s.id, s.branch_id, '1000000005', 10, now() FROM students s;
                """);

            await migrator.MigrateAsync();
            var rows = await db.Database.SqlQueryRaw<int>(
                "SELECT receipt_prefix AS \"Value\" FROM branch_receipt_counters ORDER BY branch_id").ToListAsync();
            Assert.Equal([100, 101], rows);
            // The old payment already used 1000000005 -> the counter must start after it, never reissue it.
            var last = await db.Database.SqlQueryRaw<int>(
                "SELECT last_number AS \"Value\" FROM branch_receipt_counters c JOIN branches b ON b.id = c.branch_id WHERE b.code = 'OA'").SingleAsync();
            Assert.Equal(5, last);

            // Roll back to the previous schema and forward again.
            await migrator.MigrateAsync("20261211194951_InitialCreate");
            Assert.Equal(0, await db.Database.SqlQueryRaw<int>(
                "SELECT count(*)::int AS \"Value\" FROM information_schema.columns WHERE table_name = 'branch_receipt_counters' AND column_name = 'receipt_prefix'").SingleAsync());
            await migrator.MigrateAsync();
            Assert.Equal([100, 101], await db.Database.SqlQueryRaw<int>(
                "SELECT receipt_prefix AS \"Value\" FROM branch_receipt_counters ORDER BY branch_id").ToListAsync());
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await using var admin = new NpgsqlConnection(PostgresFixture.AdminConnection);
            await admin.OpenAsync();
            await new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)", admin).ExecuteNonQueryAsync();
        }
    }
}
