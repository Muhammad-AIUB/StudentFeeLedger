namespace StudentFeeLedger.Api.Domain.Entities;

/// <summary>
/// Admission-time snapshot of one course for one student. Never updated after insert,
/// so later changes to <see cref="Course.CurrentFee"/> cannot affect it.
/// </summary>
public class StudentCourse
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int CourseId { get; set; }
    public string CourseNameSnapshot { get; set; } = string.Empty;
    public int FeeSnapshot { get; set; }
    public int DiscountAmount { get; set; }
    public int PayableAmount { get; set; }

    public Student? Student { get; set; }
    public Course? Course { get; set; }
}
