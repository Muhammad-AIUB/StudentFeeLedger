namespace StudentFeeLedger.Api.Domain.Entities;

/// <summary>Append-only. Never updated or deleted; a mistake is corrected by a <see cref="PaymentReversal"/>.</summary>
public class Payment
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int BranchId { get; set; }

    /// <summary>10 digits, unique per branch.</summary>
    public string ReceiptNumber { get; set; } = string.Empty;

    /// <summary>Whole Taka, greater than zero.</summary>
    public int Amount { get; set; }

    /// <summary>UTC. When the money was received; decides which Dhaka day's report it belongs to.</summary>
    public DateTime ReceivedAt { get; set; }

    /// <summary>UTC. When the row was written.</summary>
    public DateTime CreatedAt { get; set; }

    public Student? Student { get; set; }
    public Branch? Branch { get; set; }
    public PaymentReversal? Reversal { get; set; }
}
