using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class BranchReceiptCounterConfiguration : IEntityTypeConfiguration<BranchReceiptCounter>
{
    public void Configure(EntityTypeBuilder<BranchReceiptCounter> b)
    {
        b.ToTable("branch_receipt_counters", t =>
        {
            t.HasCheckConstraint("ck_branch_receipt_counters_last_number", "last_number >= 0 AND last_number <= 9999999");
            t.HasCheckConstraint("ck_branch_receipt_counters_prefix_range", "receipt_prefix BETWEEN 100 AND 999");
        });
        b.HasKey(x => x.BranchId);
        b.Property(x => x.BranchId).ValueGeneratedNever();
        b.Property(x => x.LastNumber).HasDefaultValue(0);
        // Two branches can never share a prefix, so receipt numbers cannot collide across branches.
        b.HasIndex(x => x.ReceiptPrefix).IsUnique();
        // The FK to branches is configured on BranchConfiguration.
    }
}
