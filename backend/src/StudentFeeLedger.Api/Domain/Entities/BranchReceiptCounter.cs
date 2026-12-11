namespace StudentFeeLedger.Api.Domain.Entities;

/// <summary>
/// One row per branch. A receipt number is allocated by incrementing <see cref="LastNumber"/>
/// atomically inside the payment transaction (row lock), so numbers are gapless and unique.
/// </summary>
public class BranchReceiptCounter
{
    public int BranchId { get; set; }
    public int LastNumber { get; set; }

    public Branch? Branch { get; set; }
}
