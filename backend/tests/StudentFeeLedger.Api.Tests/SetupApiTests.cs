using System.Net;
using Microsoft.EntityFrameworkCore;
using System.Net.Http.Json;
using StudentFeeLedger.Api.Contracts;

namespace StudentFeeLedger.Api.Tests;

/// <summary>Branch / program / course endpoints against real PostgreSQL.</summary>
public class SetupApiTests(PostgresFixture fx) : ApiTestBase(fx)
{
    [PgFact]
    public async Task Create_branch_returns_201_and_appears_in_list()
    {
        var b = await CreateBranch();
        var list = await Client.GetFromJsonAsync<List<BranchResponse>>("/branches", Json);
        Assert.Contains(list!, x => x.Id == b.Id && x.Code == b.Code);
    }

    [PgFact]
    public async Task Duplicate_branch_code_returns_409_case_insensitively()
    {
        var b = await CreateBranch();
        var r = await Client.PostAsJsonAsync("/branches", new CreateBranchRequest($"Other {Uniq()}", b.Code.ToUpperInvariant(), "Dhaka"));
        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
    }

    [PgFact]
    public async Task Duplicate_branch_name_returns_409_case_insensitively()
    {
        var b = await CreateBranch();
        var r = await Client.PostAsJsonAsync("/branches", new CreateBranchRequest("  " + b.Name.ToUpperInvariant() + " ", Uniq()[..8], "Dhaka"));
        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
    }

    [PgFact]
    public async Task Branch_name_is_unique_at_the_database_ignoring_case()
    {
        var b = await CreateBranch();
        await using var db = Fx.NewDb();
        var ex = await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync(
            "INSERT INTO branches (name, code, city) VALUES ({0}, {1}, 'Dhaka')", b.Name.ToUpperInvariant(), Uniq()[..8]));
        Assert.Contains("ix_branches_name_lower", ex.ToString());
    }

    [PgFact]
    public async Task Concurrent_same_name_branches_across_two_app_instances_create_exactly_one()
    {
        var name = "Race " + Uniq();
        var a = Fx.InstanceA.CreateClient();
        var b = Fx.InstanceB.CreateClient();
        var tasks = Enumerable.Range(0, 12).Select(i =>
            (i % 2 == 0 ? a : b).PostAsJsonAsync("/branches", new CreateBranchRequest(name, $"R{Uniq()[..8]}", "Dhaka")));
        var results = await Task.WhenAll(tasks);

        Assert.Equal(1, results.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(11, results.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        await using var db = Fx.NewDb();
        Assert.Equal(1, db.Branches.Count(x => x.Name == name));
    }

    [PgFact]
    public async Task Concurrent_same_code_branches_across_two_app_instances_create_exactly_one()
    {
        var code = Uniq()[..8];
        var a = Fx.InstanceA.CreateClient();
        var b = Fx.InstanceB.CreateClient();
        var tasks = Enumerable.Range(0, 12).Select(i =>
            (i % 2 == 0 ? a : b).PostAsJsonAsync("/branches", new CreateBranchRequest($"N{i} {Uniq()}", code, "Dhaka")));
        var results = await Task.WhenAll(tasks);
        Assert.Equal(1, results.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(11, results.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    [PgFact]
    public async Task New_branch_gets_a_receipt_counter_row()
    {
        var b = await CreateBranch();
        await using var db = Fx.NewDb();
        Assert.Equal(0, db.BranchReceiptCounters.Single(c => c.BranchId == b.Id).LastNumber);
    }

    [PgTheory]
    [InlineData("""{"name":"","code":"X1","city":"Dhaka"}""")]
    [InlineData("""{"name":"N","code":"","city":"Dhaka"}""")]
    [InlineData("""{"name":"N","code":"X1","city":"  "}""")]
    [InlineData("""{"code":"X1","city":"Dhaka"}""")]
    [InlineData("""{"name":"N","code":"THIS-CODE-IS-WAY-TOO-LONG-FOR-DB","city":"Dhaka"}""")]
    [InlineData("""{ not json""")]
    public async Task Invalid_branch_request_returns_400(string body)
    {
        var r = await PostRaw(Client, "/branches", body);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgFact]
    public async Task Create_program_with_courses_is_atomic_and_returns_201()
    {
        var p = await CreateProgram(1500, 2500);
        Assert.Equal(2, p.Courses.Count);
        Assert.Equal([1500, 2500], p.Courses.Select(c => c.CurrentFee).ToArray());
    }

    [PgFact]
    public async Task Invalid_program_creates_nothing()
    {
        var name = "Bad " + Uniq();
        // second course has a negative fee -> whole request rejected, no partial program row.
        var r = await Client.PostAsJsonAsync("/programs", new CreateProgramRequest(name,
            [new CourseInput("A", 100), new CourseInput("B", -5)]));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        await using var db = Fx.NewDb();
        Assert.False(db.Programs.Any(p => p.Name == name));
    }

    [PgTheory]
    [InlineData("""{"name":"P","courses":[]}""")]
    [InlineData("""{"name":"P","courses":[{"name":"A","currentFee":10},{"name":"a","currentFee":10}]}""")]
    [InlineData("""{"name":"P","courses":[{"name":"A"}]}""")]
    [InlineData("""{"courses":[{"name":"A","currentFee":10}]}""")]
    public async Task Invalid_program_request_returns_400(string body)
    {
        var r = await PostRaw(Client, "/programs", body);
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [PgFact]
    public async Task Patch_course_fee_updates_current_fee()
    {
        var p = await CreateProgram(1000);
        var r = await Client.PatchAsJsonAsync($"/courses/{p.Courses[0].Id}", new UpdateCourseFeeRequest(1200));
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(1200, (await r.Content.ReadFromJsonAsync<CourseResponse>(Json))!.CurrentFee);
    }

    [PgFact]
    public async Task Patch_unknown_course_returns_404()
    {
        var r = await Client.PatchAsJsonAsync("/courses/2147000000", new UpdateCourseFeeRequest(100));
        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [PgTheory]
    [InlineData("""{"currentFee":-1}""")]
    [InlineData("""{}""")]
    public async Task Patch_course_with_invalid_fee_returns_400(string body)
    {
        var p = await CreateProgram(1000);
        var r = await Client.PatchAsync($"/courses/{p.Courses[0].Id}", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }
}
