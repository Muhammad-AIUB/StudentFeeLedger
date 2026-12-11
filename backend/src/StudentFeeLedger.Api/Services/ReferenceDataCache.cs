using System.Text.Json;
using StackExchange.Redis;

namespace StudentFeeLedger.Api.Services;

/// <summary>
/// Redis cache for static reference data only (the branch list and the program/course list).
/// Balances, payments, receipts and reports are never cached (see DECISIONS.md §12).
/// Every Redis failure is swallowed and falls back to PostgreSQL, so Redis being down never breaks the API.
/// </summary>
public class ReferenceDataCache(IConnectionMultiplexer redis, ILogger<ReferenceDataCache> logger)
{
    public const string BranchesKey = "sfl:ref:branches";
    public const string ProgramsKey = "sfl:ref:programs";

    /// <summary>Safety net: even a missed invalidation heals itself after this long.</summary>
    public static readonly TimeSpan Ttl = TimeSpan.FromSeconds(60);

    /// <summary>After a Redis failure, skip Redis for this long so a dead server costs one error, not one per request.</summary>
    private static readonly TimeSpan BreakerPause = TimeSpan.FromSeconds(10);
    private long _skipRedisUntilTicks;

    private bool RedisPaused => Environment.TickCount64 < Interlocked.Read(ref _skipRedisUntilTicks);
    private void TripBreaker() => Interlocked.Exchange(ref _skipRedisUntilTicks, Environment.TickCount64 + (long)BreakerPause.TotalMilliseconds);

    public async Task<T> GetOrLoadAsync<T>(string key, Func<Task<T>> load)
    {
        if (RedisPaused) return await load();
        try
        {
            var cached = await redis.GetDatabase().StringGetAsync(key);
            if (cached.HasValue)
            {
                var value = JsonSerializer.Deserialize<T>((string)cached!);
                if (value is not null) return value;
            }
        }
        catch (Exception ex)
        {
            TripBreaker();
            logger.LogWarning(ex, "Redis read failed for {Key}; using PostgreSQL.", key);
        }

        var fresh = await load();
        if (RedisPaused) return fresh;
        try
        {
            await redis.GetDatabase().StringSetAsync(key, JsonSerializer.Serialize(fresh), Ttl);
        }
        catch (Exception ex)
        {
            TripBreaker();
            logger.LogWarning(ex, "Redis write failed for {Key}.", key);
        }
        return fresh;
    }

    /// <summary>Call after the database change is committed.</summary>
    public async Task InvalidateAsync(params string[] keys)
    {
        // Invalidation is never skipped by the breaker: Redis may be back and still hold a stale entry.
        try
        {
            await redis.GetDatabase().KeyDeleteAsync(keys.Select(k => (RedisKey)k).ToArray());
        }
        catch (Exception ex)
        {
            TripBreaker();
            // The TTL bounds how long a stale entry can survive if the delete is lost.
            logger.LogWarning(ex, "Redis invalidation failed for {Keys}; entries expire within {Ttl}s.", keys, Ttl.TotalSeconds);
        }
    }
}
