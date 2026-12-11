using System.Net;

namespace StudentFeeLedger.Api.Tests;

/// <summary>The frontend may call the API directly (absolute VITE_API_BASE_URL) from an allowed origin.</summary>
public class CorsTests(PostgresFixture fx) : ApiTestBase(fx)
{
    [PgFact]
    public async Task Preflight_from_the_vite_dev_origin_is_allowed_for_patch_with_json()
    {
        var req = new HttpRequestMessage(HttpMethod.Options, "/courses/1");
        req.Headers.Add("Origin", "http://localhost:5173");
        req.Headers.Add("Access-Control-Request-Method", "PATCH");
        req.Headers.Add("Access-Control-Request-Headers", "content-type");
        var r = await Client.SendAsync(req);

        Assert.True(r.StatusCode is HttpStatusCode.NoContent or HttpStatusCode.OK);
        Assert.Equal("http://localhost:5173", r.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [PgFact]
    public async Task Simple_request_from_an_unlisted_origin_gets_no_cors_header()
    {
        var req = new HttpRequestMessage(HttpMethod.Get, "/branches");
        req.Headers.Add("Origin", "http://evil.example");
        var r = await Client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.False(r.Headers.Contains("Access-Control-Allow-Origin"));
    }
}
