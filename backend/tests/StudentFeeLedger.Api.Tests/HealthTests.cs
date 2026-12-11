using System.Net;
using System.Net.Http.Json;

namespace StudentFeeLedger.Api.Tests;

public class HealthTests(PostgresFixture fx) : ApiTestBase(fx)
{
    [PgFact]
    public async Task Health_returns_200_when_the_database_is_reachable_even_if_redis_is_down()
    {
        var r = await Client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var body = await r.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal("ok", body!["status"]);
    }
}
