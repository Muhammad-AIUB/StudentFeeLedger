using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudentFeeLedger.Api.Contracts;
using StudentFeeLedger.Api.Domain.Entities;
using StudentFeeLedger.Api.Infrastructure.Data;
using StudentFeeLedger.Api.Services;

namespace StudentFeeLedger.Api.Controllers;

[ApiController]
[Route("students")]
public partial class StudentsController(AppDbContext db) : ControllerBase
{
    [GeneratedRegex(@"^\+?\d{7,15}$")]
    private static partial Regex MobilePattern();

    [HttpPost]
    public async Task<IActionResult> Create(CreateStudentRequest? req, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        var name = req?.Name?.Trim();
        var mobile = req?.Mobile?.Trim();
        if (string.IsNullOrEmpty(name)) errors.Add("name", "Name is required.");
        else if (name.Length > 150) errors.Add("name", "Name must be at most 150 characters.");
        if (string.IsNullOrEmpty(mobile)) errors.Add("mobile", "Mobile is required.");
        else if (!MobilePattern().IsMatch(mobile)) errors.Add("mobile", "Mobile must be 7-15 digits, optionally starting with '+'.");
        if (req?.BranchId is null) errors.Add("branchId", "BranchId is required.");
        if (req?.ProgramId is null) errors.Add("programId", "ProgramId is required.");

        var courseIds = req?.CourseIds ?? [];
        if (courseIds.Count == 0) errors.Add("courseIds", "Select at least one course.");
        else if (courseIds.Distinct().Count() != courseIds.Count) errors.Add("courseIds", "Duplicate course IDs are not allowed.");

        var pct = req?.DiscountPercent;
        if (pct is null) errors.Add("discountPercent", "DiscountPercent is required (use 0 for none).");
        else if (pct < 0 || pct > 100) errors.Add("discountPercent", "Discount must be between 0 and 100.");
        else if (pct * 100 != decimal.Truncate(pct.Value * 100)) errors.Add("discountPercent", "Discount may have at most 2 decimal places.");
        if (errors.Count > 0) return this.Validation(errors);

        var branchId = req!.BranchId!.Value;
        var programId = req.ProgramId!.Value;
        if (!await db.Branches.AnyAsync(b => b.Id == branchId, ct))
            return this.Problem(404, "Branch not found", $"Branch {branchId} does not exist.");
        if (!await db.Programs.AnyAsync(p => p.Id == programId, ct))
            return this.Problem(404, "Program not found", $"Program {programId} does not exist.");

        // Fees come from the database, never from the request. Ordered by id for a deterministic discount allocation.
        var courses = await db.Courses.AsNoTracking()
            .Where(c => courseIds.Contains(c.Id)).OrderBy(c => c.Id).ToListAsync(ct);
        var missing = courseIds.Except(courses.Select(c => c.Id)).ToList();
        if (missing.Count > 0)
            return this.Problem(404, "Course not found", $"Course(s) {string.Join(", ", missing)} do not exist.");
        var foreign = courses.Where(c => c.ProgramId != programId).Select(c => c.Id).ToList();
        if (foreign.Count > 0)
            return this.Validation(new() { ["courseIds"] = [$"Course(s) {string.Join(", ", foreign)} do not belong to program {programId}."] });

        var (totalFee, totalDiscount, lines) = FeeCalculator.Calculate(courses.Select(c => c.CurrentFee).ToList(), pct!.Value);

        var student = new Student
        {
            // Placeholder, replaced by the id-based code inside the same transaction.
            StudentCode = Guid.NewGuid().ToString("N")[..20],
            Name = name!, Mobile = mobile!, BranchId = branchId, ProgramId = programId,
            DiscountPercent = pct.Value,
            TotalFee = totalFee, TotalDiscount = totalDiscount, TotalPayable = totalFee - totalDiscount,
            CreatedAt = DateTime.UtcNow,
            Courses = courses.Select((c, i) => new StudentCourse
            {
                CourseId = c.Id, CourseNameSnapshot = c.Name, FeeSnapshot = lines[i].Fee,
                DiscountAmount = lines[i].Discount, PayableAmount = lines[i].Payable,
            }).ToList(),
        };

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        db.Students.Add(student);
        await db.SaveChangesAsync(ct);
        student.StudentCode = $"STU-{student.Id:D6}";
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var detail = await LoadDetail(student.Id, ct);
        return Created($"/students/{student.Id}", detail);
    }

    [HttpGet]
    public async Task<ActionResult<List<StudentListItem>>> List([FromQuery] string? search, CancellationToken ct)
    {
        var q = db.Students.AsNoTracking();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            var pattern = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(s => EF.Functions.ILike(s.Name, pattern) || EF.Functions.ILike(s.Mobile, pattern));
        }
        // Paid = payments that have not been reversed.
        return await q.OrderBy(s => s.Id).Select(s => new
            {
                s.Id, s.StudentCode, s.Name, s.Mobile, ProgramName = s.Program!.Name, s.TotalPayable,
                Paid = s.Payments.Where(p => p.Reversal == null).Sum(p => (int?)p.Amount) ?? 0,
            })
            .Select(x => new StudentListItem(x.Id, x.StudentCode, x.Name, x.Mobile, x.ProgramName,
                x.TotalPayable, x.Paid, x.TotalPayable - x.Paid))
            .ToListAsync(ct);
    }

    [HttpGet("{studentId:int}")]
    public async Task<IActionResult> Get(int studentId, CancellationToken ct)
    {
        var detail = await LoadDetail(studentId, ct);
        return detail is null ? this.Problem(404, "Student not found", $"Student {studentId} does not exist.") : Ok(detail);
    }

    private async Task<StudentDetailResponse?> LoadDetail(int id, CancellationToken ct)
    {
        var s = await db.Students.AsNoTracking().AsSplitQuery()
            .Include(x => x.Branch).Include(x => x.Program)
            .Include(x => x.Courses).Include(x => x.Payments).ThenInclude(p => p.Reversal)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return null;

        var paid = s.Payments.Where(p => p.Reversal == null).Sum(p => p.Amount);
        return new StudentDetailResponse(
            s.Id, s.StudentCode, s.Name, s.Mobile, s.BranchId, s.Branch!.Name, s.ProgramId, s.Program!.Name,
            s.DiscountPercent, s.TotalFee, s.TotalDiscount, s.TotalPayable, paid, s.TotalPayable - paid, s.CreatedAt,
            s.Courses.OrderBy(c => c.CourseId)
                .Select(c => new StudentCourseResponse(c.CourseId, c.CourseNameSnapshot, c.FeeSnapshot, c.DiscountAmount, c.PayableAmount)).ToList(),
            s.Payments.OrderBy(p => p.ReceivedAt).ThenBy(p => p.Id)
                .Select(p => new PaymentResponse(p.Id, p.ReceiptNumber, p.Amount, p.ReceivedAt, p.CreatedAt, p.Reversal != null)).ToList(),
            s.Payments.Where(p => p.Reversal != null).OrderBy(p => p.Reversal!.ReversedAt)
                .Select(p => new ReversalResponse(p.Reversal!.Id, p.Id, p.ReceiptNumber, p.Amount, p.Reversal.Reason, p.Reversal.ReversedAt)).ToList());
    }
}
