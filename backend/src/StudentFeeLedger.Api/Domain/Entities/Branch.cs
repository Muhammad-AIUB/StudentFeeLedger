namespace StudentFeeLedger.Api.Domain.Entities;

public class Branch
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;

    /// <summary>UTC.</summary>
    public DateTime CreatedAt { get; set; }

    public BranchReceiptCounter? ReceiptCounter { get; set; }
    public ICollection<Student> Students { get; set; } = new List<Student>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}
