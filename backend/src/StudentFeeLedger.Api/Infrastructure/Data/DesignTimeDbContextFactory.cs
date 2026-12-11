using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using StudentFeeLedger.Api.Configuration;

namespace StudentFeeLedger.Api.Infrastructure.Data;

/// <summary>
/// Used only by `dotnet ef`. Reads the same ConnectionStrings__Postgres variable as the app.
/// Generating a migration never connects, so a placeholder (no password) is used when unset.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("ConnectionStrings__Postgres")
            ?? "Host=localhost;Database=studentfeeledger";

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseStudentFeeLedgerNpgsql(connectionString)
            .Options;
        return new AppDbContext(options);
    }
}
