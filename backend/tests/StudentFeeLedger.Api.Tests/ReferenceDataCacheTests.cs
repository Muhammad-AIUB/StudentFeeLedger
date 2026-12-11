using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StackExchange.Redis;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Tests;

/// <summary>
/// Branch and program lists are cached in Redis; balances never are. These tests need a real Redis
/// (SFL_TEST_REDIS) and are skipped, visibly, without one.
/// </summary>
public class ReferenceDataCacheTests(PostgresFixture fx) : ApiTestBase(fx)
{
    private static IDatabase RedisDb()
        => ConnectionMultiplexer.Connect(PostgresFixture.RedisConnection!).GetDatabase();

    private async Task<List<BranchResponse>> Branches(HttpClient c)
        => (await c.GetFromJsonAsync<List<BranchResponse>>("/branches", Json))!;

    private async Task<List<ProgramResponse>> Programs(HttpClient c)
        => (await c.GetFromJsonAsync<List<ProgramResponse>>("/programs", Json))!;

    [RedisFact]
    public async Task Branch_list_is_cached_in_redis_with_a_ttl_and_invalidated_by_create()
    {
        var redis = RedisDb();
        await redis.KeyDeleteAsync(ReferenceDataCache.BranchesKey);
        var b1 = await CreateBranch();
        await Branches(Client); // fills the cache

        Assert.True(await redis.KeyExistsAsync(ReferenceDataCache.BranchesKey));
        var ttl = await redis.KeyTimeToLiveAsync(ReferenceDataCache.BranchesKey);
        Assert.NotNull(ttl);
        Assert.InRange(ttl!.Value.TotalSeconds, 1, ReferenceDataCache.Ttl.TotalSeconds);

        // Change the row behind the API's back: the cached list must still be served (proves it is a cache hit).
        await using (var db = Fx.NewDb())
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE branches SET city = 'Hidden' WHERE id = {b1.Id}");
        Assert.Equal("Dhaka", (await Branches(Client)).Single(b => b.Id == b1.Id).City);

        // Creating a branch through the API invalidates the cache, so the fresh list is read.
        var b2 = await CreateBranch();
        Assert.False(await redis.KeyExistsAsync(ReferenceDataCache.BranchesKey));
        var fresh = await Branches(Client);
        Assert.Equal("Hidden", fresh.Single(b => b.Id == b1.Id).City);
        Assert.Contains(fresh, b => b.Id == b2.Id);
    }

    [RedisFact]
    public async Task Fee_update_and_program_create_invalidate_the_program_list_across_instances()
    {
        var redis = RedisDb();
        await redis.KeyDeleteAsync(ReferenceDataCache.ProgramsKey);
        var p = await CreateProgram(1000);
        var courseId = p.Courses.Single().Id;
        await Programs(Client); // instance A fills the cache
        Assert.True(await redis.KeyExistsAsync(ReferenceDataCache.ProgramsKey));

        // A different API instance changes the fee; instance A must see it immediately (shared Redis, not local memory).
        var instanceB = Fx.InstanceB.CreateClient();
        var patch = await instanceB.PatchAsJsonAsync($"/courses/{courseId}", new UpdateCourseFeeRequest(2500));
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);
        Assert.Equal(2500, (await Programs(Client)).Single(x => x.Id == p.Id).Courses.Single().CurrentFee);

        await Programs(Client);
        var p2 = await CreateProgram(500);
        Assert.Contains(await Programs(Client), x => x.Id == p2.Id);
    }

    [RedisFact]
    public async Task Admission_uses_the_database_fee_even_when_the_cached_list_is_stale()
    {
        var b = await CreateBranch();
        var p = await CreateProgram(1000);
        var courseId = p.Courses.Single().Id;
        await Programs(Client); // cache holds fee 1000

        await using (var db = Fx.NewDb())
            await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE courses SET current_fee = 4000 WHERE id = {courseId}");
        Assert.Equal(1000, (await Programs(Client)).Single(x => x.Id == p.Id).Courses.Single().CurrentFee); // stale

        var student = await AdmitOk(b, p, [courseId], 0);
        Assert.Equal(4000, student.TotalPayable); // money always follows PostgreSQL, never the cache
    }

    [RedisFact]
    public async Task Api_serves_lists_from_postgres_when_redis_is_unreachable()
    {
        await using var factory = new WebApplicationFactory<global::Program>().WithWebHostBuilder(b =>
            b.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(
                new Dictionary<string, string?> { ["ConnectionStrings:Redis"] = "localhost:6399" })));
        var client = factory.CreateClient();
        var created = await client.PostAsJsonAsync("/branches", new CreateBranchRequest($"Down {Uniq()}", Uniq()[..8], "Dhaka"));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.NotEmpty(await Branches(client));
        Assert.NotEmpty(await Programs(client));
    }
}
