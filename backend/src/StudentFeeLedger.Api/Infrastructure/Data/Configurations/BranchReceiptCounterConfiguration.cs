using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class BranchReceiptCounterConfiguration : IEntityTypeConfiguration<BranchReceiptCounter>
{
    public void Configure(EntityTypeBuilder<BranchReceiptCounter> b)
    {
        b.ToTable("branch_receipt_counters", t =>
            t.HasCheckConstraint("ck_branch_receipt_counters_last_number", "last_number >= 0"));
        b.HasKey(x => x.BranchId);
        b.Property(x => x.BranchId).ValueGeneratedNever();
        b.Property(x => x.LastNumber).HasDefaultValue(0);
        // The FK to branches is configured on BranchConfiguration.
    }
}
