namespace StudentFeeLedger.Api.Domain.Entities;

public class Student
{
    public int Id { get; set; }
    public string StudentCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Mobile { get; set; } = string.Empty;
    public int BranchId { get; set; }
    public int ProgramId { get; set; }

    /// <summary>0 to 100, at most 2 decimal places.</summary>
    public decimal DiscountPercent { get; set; }

    // Admission-time totals in whole Taka. TotalPayable = TotalFee - TotalDiscount.
    public int TotalFee { get; set; }
    public int TotalDiscount { get; set; }
    public int TotalPayable { get; set; }

    /// <summary>UTC.</summary>
    public DateTime CreatedAt { get; set; }

    public Branch? Branch { get; set; }
    public Program? Program { get; set; }
    public ICollection<StudentCourse> Courses { get; set; } = new List<StudentCourse>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}
