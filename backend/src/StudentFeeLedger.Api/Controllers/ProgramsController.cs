using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Controllers;

[ApiController]
public class ProgramsController(AppDbContext db, ReferenceDataCache cache) : ControllerBase
{
    [HttpGet("programs")]
    public async Task<ActionResult<List<ProgramResponse>>> List(CancellationToken ct)
        => await cache.GetOrLoadAsync(ReferenceDataCache.ProgramsKey, async () =>
        {
            var programs = await db.Programs.AsNoTracking().Include(p => p.Courses).OrderBy(p => p.Id).ToListAsync(ct);
            return programs.Select(ToResponse).ToList();
        });

    [HttpPost("programs")]
    public async Task<IActionResult> Create(CreateProgramRequest? req, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        var name = req?.Name?.Trim();
        if (string.IsNullOrEmpty(name)) errors.Add("name", "Program name is required.");
        else if (name.Length > 200) errors.Add("name", "Program name must be at most 200 characters.");

        var inputs = req?.Courses ?? [];
        if (inputs.Count == 0) errors.Add("courses", "At least one course is required.");

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < inputs.Count; i++)
        {
            var c = inputs[i];
            var cname = c?.Name?.Trim();
            if (string.IsNullOrEmpty(cname)) errors.Add($"courses[{i}].name", "Course name is required.");
            else if (cname.Length > 200) errors.Add($"courses[{i}].name", "Course name must be at most 200 characters.");
            else if (!seen.Add(cname)) errors.Add($"courses[{i}].name", $"Duplicate course name '{cname}' in this program.");
            if (c?.CurrentFee is null) errors.Add($"courses[{i}].currentFee", "Course fee is required.");
            else if (c.CurrentFee < 0) errors.Add($"courses[{i}].currentFee", "Course fee must not be negative.");
        }
        if (errors.Count > 0) return this.Validation(errors);

        var now = DateTime.UtcNow;
        var program = new Domain.Entities.Program
        {
            Name = name!,
            CreatedAt = now,
            Courses = inputs.Select(c => new Course { Name = c.Name!.Trim(), CurrentFee = c.CurrentFee!.Value, UpdatedAt = now }).ToList(),
        };
        // A single SaveChanges is one transaction: the program and all its courses are stored together or not at all.
        db.Programs.Add(program);
        await db.SaveChangesAsync(ct);
        await cache.InvalidateAsync(ReferenceDataCache.ProgramsKey);
        return Created($"/programs/{program.Id}", ToResponse(program));
    }

    [HttpPatch("courses/{courseId:int}")]
    public async Task<IActionResult> UpdateFee(int courseId, UpdateCourseFeeRequest? req, CancellationToken ct)
    {
        if (req?.CurrentFee is null) return this.Validation(new() { ["currentFee"] = ["Course fee is required."] });
        if (req.CurrentFee < 0) return this.Validation(new() { ["currentFee"] = ["Course fee must not be negative."] });

        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId, ct);
        if (course is null) return this.Problem(404, "Course not found", $"Course {courseId} does not exist.");

        // Only the course's current fee changes. StudentCourse rows hold their own snapshots and are not touched.
        course.CurrentFee = req.CurrentFee.Value;
        course.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await cache.InvalidateAsync(ReferenceDataCache.ProgramsKey);
        return Ok(new CourseResponse(course.Id, course.ProgramId, course.Name, course.CurrentFee, course.UpdatedAt));
    }

    private static ProgramResponse ToResponse(Domain.Entities.Program p) => new(
        p.Id, p.Name, p.CreatedAt,
        p.Courses.OrderBy(c => c.Id)
            .Select(c => new CourseResponse(c.Id, c.ProgramId, c.Name, c.CurrentFee, c.UpdatedAt)).ToList());
}
