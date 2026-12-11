namespace StudentFeeLedger.Api.Domain.Entities;

/// <summary>Append-only. At most one per payment.</summary>
public class PaymentReversal
{
    public int Id { get; set; }
    public int PaymentId { get; set; }
    public string Reason { get; set; } = string.Empty;

    /// <summary>UTC. When the reversal happened; decides which Dhaka day's report it belongs to.</summary>
    public DateTime ReversedAt { get; set; }

    /// <summary>UTC. When the row was written.</summary>
    public DateTime CreatedAt { get; set; }

    public Payment? Payment { get; set; }
}
