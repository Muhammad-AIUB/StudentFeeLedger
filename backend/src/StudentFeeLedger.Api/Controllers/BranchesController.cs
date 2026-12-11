using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Controllers;

[ApiController]
[Route("branches")]
public class BranchesController(AppDbContext db, ReferenceDataCache cache) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<BranchResponse>>> List(CancellationToken ct)
        => await cache.GetOrLoadAsync(ReferenceDataCache.BranchesKey, () =>
            db.Branches.AsNoTracking().OrderBy(b => b.Id)
                .Select(b => new BranchResponse(b.Id, b.Name, b.Code, b.City, b.CreatedAt))
                .ToListAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Create(CreateBranchRequest? req, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        var name = req?.Name?.Trim();
        var code = req?.Code?.Trim();
        var city = req?.City?.Trim();
        if (string.IsNullOrEmpty(name)) errors.Add("name", "Name is required.");
        else if (name.Length > 150) errors.Add("name", "Name must be at most 150 characters.");
        if (string.IsNullOrEmpty(code)) errors.Add("code", "Code is required.");
        else if (code.Length > 20) errors.Add("code", "Code must be at most 20 characters.");
        if (string.IsNullOrEmpty(city)) errors.Add("city", "City is required.");
        else if (city.Length > 100) errors.Add("city", "City must be at most 100 characters.");
        if (errors.Count > 0) return this.Validation(errors);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Serialise branch creation so the name check below cannot race (the unique index on lower(name) is the backstop).
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(7001)", ct);

        var codeLower = code!.ToLower();
        var nameLower = name!.ToLower();
        var conflicts = await db.Branches.AsNoTracking()
            .Where(b => b.Code.ToLower() == codeLower || b.Name.ToLower() == nameLower)
            .Select(b => new { b.Code, b.Name }).ToListAsync(ct);
        if (conflicts.Any(b => b.Code.ToLower() == codeLower))
            return this.Problem(409, "Duplicate branch code", $"A branch with code '{code}' already exists.");
        if (conflicts.Any(b => b.Name.ToLower() == nameLower))
            return this.Problem(409, "Duplicate branch name", $"A branch named '{name}' already exists.");

        // Next free 3-digit receipt prefix (100-999). Safe under the advisory lock; the unique index is the backstop.
        var maxPrefix = await db.BranchReceiptCounters.MaxAsync(c => (int?)c.ReceiptPrefix, ct) ?? 99;
        if (maxPrefix >= 999)
            return this.Problem(409, "Receipt prefixes exhausted", "No free 3-digit receipt prefix is left for a new branch.");

        var branch = new Branch { Name = name, Code = code, City = city!, CreatedAt = DateTime.UtcNow };
        // Receipt counter row starts at 0 so the first payment can lock and increment it.
        branch.ReceiptCounter = new BranchReceiptCounter { ReceiptPrefix = maxPrefix + 1, LastNumber = 0 };
        db.Branches.Add(branch);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            return ex.UniqueViolationConstraint() == "ix_branches_name_lower"
                ? this.Problem(409, "Duplicate branch name", $"A branch named '{name}' already exists.")
                : this.Problem(409, "Duplicate branch code", $"A branch with code '{code}' already exists.");
        }
        await tx.CommitAsync(ct);
        await cache.InvalidateAsync(ReferenceDataCache.BranchesKey);

        var body = new BranchResponse(branch.Id, branch.Name, branch.Code, branch.City, branch.CreatedAt);
        return Created($"/branches/{branch.Id}", body);
    }
}
