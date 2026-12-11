namespace StudentFeeLedger.Api.Domain.Entities;

public class Course
{
    public int Id { get; set; }
    public int ProgramId { get; set; }
    public string Name { get; set; } = string.Empty;

    /// <summary>Current fee in whole Taka. Admissions copy this into <see cref="StudentCourse.FeeSnapshot"/>.</summary>
    public int CurrentFee { get; set; }

    /// <summary>UTC. Set whenever the fee changes.</summary>
    public DateTime UpdatedAt { get; set; }

    public Program? Program { get; set; }
}
