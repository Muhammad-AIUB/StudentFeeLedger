namespace StudentFeeLedger.Api.Domain.Entities;

public class Program
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;

    /// <summary>UTC.</summary>
    public DateTime CreatedAt { get; set; }

    public ICollection<Course> Courses { get; set; } = new List<Course>();
    public ICollection<Student> Students { get; set; } = new List<Student>();
}
