using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace StudentFeeLedger.Api.Controllers;

public static class ApiHelpers
{
    public static ObjectResult Validation(this ControllerBase c, Dictionary<string, string[]> errors)
        => new(new ValidationProblemDetails(errors) { Status = 400, Title = "One or more validation errors occurred." })
        { StatusCode = 400 };

    public static ObjectResult Problem(this ControllerBase c, int status, string title, string detail)
        => new(new ProblemDetails { Status = status, Title = title, Detail = detail }) { StatusCode = status };

    public static bool IsUniqueViolation(this Exception ex)
        => ex.InnerException is PostgresException { SqlState: "23505" };

    /// <summary>Name of the violated constraint/index when the failure is a unique violation, else null.</summary>
    public static string? UniqueViolationConstraint(this Exception ex)
        => ex.InnerException is PostgresException { SqlState: "23505" } pg ? pg.ConstraintName : null;

    public static void Add(this Dictionary<string, string[]> errors, string key, string message)
        => errors[key] = errors.TryGetValue(key, out var existing) ? [.. existing, message] : [message];
}
