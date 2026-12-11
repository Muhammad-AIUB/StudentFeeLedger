using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using StudentFeeLedger.Api.Configuration;
using StudentFeeLedger.Api.Infrastructure.Data;

namespace StudentFeeLedger.Api.Tests;

/// <summary>
/// Real PostgreSQL integration environment. Set SFL_TEST_POSTGRES to a connection string for a server where
/// the user may CREATE/DROP DATABASE; a fresh database is created, migrated and dropped per test run.
/// Without it the integration tests are reported as SKIPPED (never as passed).
/// Two separate application instances (factories) share the database to model a multi-instance deployment.
/// </summary>
public sealed class PostgresFixture : IAsyncLifetime
{
    public const string EnvVar = "SFL_TEST_POSTGRES";
    public static string? AdminConnection => Environment.GetEnvironmentVariable(EnvVar);
    public const string RedisEnvVar = "SFL_TEST_REDIS";
    public static string? RedisConnection => Environment.GetEnvironmentVariable(RedisEnvVar);

    private readonly string _dbName = "sfl_test_" + Guid.NewGuid().ToString("N")[..12];
    private string? _connectionString;
    private string? _oldPg, _oldRedis;

    public WebApplicationFactory<global::Program> InstanceA { get; private set; } = null!;
    public WebApplicationFactory<global::Program> InstanceB { get; private set; } = null!;
    public string ConnectionString => _connectionString!;

    public async Task InitializeAsync()
    {
        if (AdminConnection is null) return;

        await using (var admin = new NpgsqlConnection(AdminConnection))
        {
            await admin.OpenAsync();
            await using var cmd = new NpgsqlCommand($"CREATE DATABASE \"{_dbName}\"", admin);
            await cmd.ExecuteNonQueryAsync();
        }
        _connectionString = new NpgsqlConnectionStringBuilder(AdminConnection) { Database = _dbName }.ConnectionString;

        var options = new DbContextOptionsBuilder<AppDbContext>().UseStudentFeeLedgerNpgsql(_connectionString).Options;
        await using (var db = new AppDbContext(options))
        {
            await db.Database.MigrateAsync();
            // Test-only trigger: lets a test force a failure part-way through an admission to prove atomicity.
            await db.Database.ExecuteSqlRawAsync("""
                CREATE FUNCTION test_boom() RETURNS trigger AS $$
                BEGIN
                  IF NEW.course_name_snapshot = 'ATOMICITY_BOOM' THEN RAISE EXCEPTION 'forced failure'; END IF;
                  RETURN NEW;
                END $$ LANGUAGE plpgsql;
                CREATE TRIGGER test_boom BEFORE INSERT ON student_courses
                  FOR EACH ROW EXECUTE FUNCTION test_boom();
                -- Test-only trigger: fails a payment insert AFTER the receipt counter was incremented in the same transaction.
                CREATE FUNCTION test_payment_boom() RETURNS trigger AS $$
                BEGIN
                  IF NEW.amount = 7777 THEN RAISE EXCEPTION 'forced payment failure'; END IF;
                  RETURN NEW;
                END $$ LANGUAGE plpgsql;
                CREATE TRIGGER test_payment_boom BEFORE INSERT ON payments
                  FOR EACH ROW EXECUTE FUNCTION test_payment_boom();
                """);
        }

        _oldPg = Environment.GetEnvironmentVariable("ConnectionStrings__Postgres");
        _oldRedis = Environment.GetEnvironmentVariable("ConnectionStrings__Redis");
        Environment.SetEnvironmentVariable("ConnectionStrings__Postgres", _connectionString);
        // Without SFL_TEST_REDIS the app points at a closed port, so every test also exercises the Redis-down
        // fallback to PostgreSQL. With it, the reference-data cache runs against a real Redis.
        Environment.SetEnvironmentVariable("ConnectionStrings__Redis", RedisConnection ?? "localhost:6399");

        InstanceA = new WebApplicationFactory<global::Program>();
        InstanceB = new WebApplicationFactory<global::Program>();
        _ = InstanceA.Server;
        _ = InstanceB.Server;
    }

    public async Task DisposeAsync()
    {
        if (_connectionString is null) return;
        InstanceA?.Dispose();
        InstanceB?.Dispose();
        Environment.SetEnvironmentVariable("ConnectionStrings__Postgres", _oldPg);
        Environment.SetEnvironmentVariable("ConnectionStrings__Redis", _oldRedis);
        NpgsqlConnection.ClearAllPools();
        await using var admin = new NpgsqlConnection(AdminConnection);
        await admin.OpenAsync();
        await using var cmd = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{_dbName}\" WITH (FORCE)", admin);
        await cmd.ExecuteNonQueryAsync();
    }

    public AppDbContext NewDb()
        => new(new DbContextOptionsBuilder<AppDbContext>().UseStudentFeeLedgerNpgsql(ConnectionString).Options);
}

[CollectionDefinition(Name)]
public class PostgresCollection : ICollectionFixture<PostgresFixture>
{
    public const string Name = "postgres";
}

/// <summary>[Fact] that is skipped (visibly) when no PostgreSQL is configured.</summary>
public sealed class PgFactAttribute : FactAttribute
{
    public PgFactAttribute()
    {
        if (PostgresFixture.AdminConnection is null)
            Skip = $"{PostgresFixture.EnvVar} not set: PostgreSQL integration test not run.";
    }
}

/// <summary>[Theory] that is skipped (visibly) when no PostgreSQL is configured.</summary>
public sealed class PgTheoryAttribute : TheoryAttribute
{
    public PgTheoryAttribute()
    {
        if (PostgresFixture.AdminConnection is null)
            Skip = $"{PostgresFixture.EnvVar} not set: PostgreSQL integration test not run.";
    }
}

/// <summary>[Fact] that is skipped (visibly) unless both PostgreSQL and Redis test servers are configured.</summary>
public sealed class RedisFactAttribute : FactAttribute
{
    public RedisFactAttribute()
    {
        if (PostgresFixture.AdminConnection is null || PostgresFixture.RedisConnection is null)
            Skip = $"{PostgresFixture.EnvVar} and {PostgresFixture.RedisEnvVar} must both be set: Redis cache test not run.";
    }
}
