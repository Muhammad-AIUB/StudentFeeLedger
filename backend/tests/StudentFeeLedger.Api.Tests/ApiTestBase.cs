using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Tests;

[Collection(PostgresCollection.Name)]
public abstract class ApiTestBase(PostgresFixture fx)
{
    protected PostgresFixture Fx { get; } = fx;
    protected HttpClient Client => Fx.InstanceA.CreateClient();
    protected static string Uniq() => Guid.NewGuid().ToString("N")[..10];

    protected static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    protected static Task<HttpResponseMessage> PostRaw(HttpClient c, string url, string json)
        => c.PostAsync(url, new StringContent(json, Encoding.UTF8, "application/json"));

    protected async Task<BranchResponse> CreateBranch(string? name = null, string? code = null)
    {
        var u = Uniq();
        var r = await Client.PostAsJsonAsync("/branches", new CreateBranchRequest(name ?? $"Branch {u}", code ?? u[..8], "Dhaka"));
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<BranchResponse>(Json))!;
    }

    protected async Task<ProgramResponse> CreateProgram(params int[] fees)
    {
        var u = Uniq();
        var courses = fees.Select((f, i) => new CourseInput($"Course {u}-{i}", f)).ToList();
        var r = await Client.PostAsJsonAsync("/programs", new CreateProgramRequest($"Program {u}", courses));
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<ProgramResponse>(Json))!;
    }

    protected Task<HttpResponseMessage> Admit(
        BranchResponse b, ProgramResponse p, IEnumerable<int> courseIds, decimal? pct, string? name = null, string? mobile = null,
        HttpClient? client = null)
        => (client ?? Client).PostAsJsonAsync("/students", new CreateStudentRequest(
            name ?? $"Student {Uniq()}", mobile ?? "01" + Random.Shared.NextInt64(100000000, 999999999),
            b.Id, p.Id, courseIds.ToList(), pct));

    protected async Task<StudentDetailResponse> AdmitOk(
        BranchResponse b, ProgramResponse p, IEnumerable<int> courseIds, decimal pct, string? name = null, string? mobile = null)
    {
        var r = await Admit(b, p, courseIds, pct, name, mobile);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<StudentDetailResponse>(Json))!;
    }

    protected async Task<StudentDetailResponse> GetStudent(int id)
    {
        var r = await Client.GetAsync($"/students/{id}");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<StudentDetailResponse>(Json))!;
    }

    protected async Task AddPayment(int studentId, int branchId, int amount, string receipt, bool reversed = false)
    {
        await using var db = Fx.NewDb();
        var p = new Payment
        {
            StudentId = studentId, BranchId = branchId, ReceiptNumber = receipt, Amount = amount,
            ReceivedAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow,
        };
        if (reversed) p.Reversal = new PaymentReversal { Reason = "test", ReversedAt = DateTime.UtcNow, CreatedAt = DateTime.UtcNow };
        db.Payments.Add(p);
        await db.SaveChangesAsync();
    }
}
