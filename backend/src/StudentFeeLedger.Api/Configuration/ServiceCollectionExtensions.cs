using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Configuration;

public static class ServiceCollectionExtensions
{
    public static DbContextOptionsBuilder<TContext> UseStudentFeeLedgerNpgsql<TContext>(
        this DbContextOptionsBuilder<TContext> options, string connectionString) where TContext : DbContext
    {
        ((DbContextOptionsBuilder)options).UseStudentFeeLedgerNpgsql(connectionString);
        return options;
    }

    public static DbContextOptionsBuilder UseStudentFeeLedgerNpgsql(
        this DbContextOptionsBuilder options, string connectionString)
        => options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention();

    /// <summary>PostgreSQL via ConnectionStrings:Postgres (env: ConnectionStrings__Postgres).</summary>
    public static IServiceCollection AddPostgres(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Postgres");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                "PostgreSQL is not configured. Set the ConnectionStrings__Postgres environment variable.");

        services.AddDbContext<AppDbContext>(o => o.UseStudentFeeLedgerNpgsql(connectionString));
        return services;
    }

    /// <summary>
    /// Redis via ConnectionStrings:Redis (env: ConnectionStrings__Redis). Used by ReferenceDataCache for the branch
    /// and program lists only. The app still starts and serves from PostgreSQL if Redis is down
    /// (AbortOnConnectFail = false, short timeouts, every cache call is wrapped).
    /// </summary>
    public static IServiceCollection AddRedis(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Redis");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                "Redis is not configured. Set the ConnectionStrings__Redis environment variable.");

        var redisOptions = ConfigurationOptions.Parse(connectionString);
        redisOptions.AbortOnConnectFail = false;
        redisOptions.ConnectTimeout = 2000;
        redisOptions.AsyncTimeout = 1000;
        redisOptions.BacklogPolicy = BacklogPolicy.FailFast; // while disconnected, fail at once instead of queueing

        services.AddSingleton<IConnectionMultiplexer>(_ => ConnectionMultiplexer.Connect(redisOptions));
        services.AddSingleton<ReferenceDataCache>();
        return services;
    }
}
