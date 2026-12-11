namespace StudentFeeLedger.Api.Domain.Entities;

/// <summary>
/// One row per branch. A receipt number is <see cref="ReceiptPrefix"/> (3 digits, 100-999, unique per branch)
/// followed by a 7-digit sequence. The sequence is allocated by incrementing <see cref="LastNumber"/>
/// atomically inside the payment transaction (row lock), so numbers are gapless and unique.
/// </summary>
public class BranchReceiptCounter
{
    public int BranchId { get; set; }

    /// <summary>3-digit branch prefix (100-999). Unique across branches; never changes once assigned.</summary>
    public int ReceiptPrefix { get; set; }

    /// <summary>Last 7-digit sequence handed out (0 = none yet). Max 9,999,999.</summary>
    public int LastNumber { get; set; }

    public Branch? Branch { get; set; }
}
