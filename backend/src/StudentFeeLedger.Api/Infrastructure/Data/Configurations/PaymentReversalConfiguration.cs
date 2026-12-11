using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class PaymentReversalConfiguration : IEntityTypeConfiguration<PaymentReversal>
{
    public void Configure(EntityTypeBuilder<PaymentReversal> b)
    {
        b.ToTable("payment_reversals", t =>
            t.HasCheckConstraint("ck_payment_reversals_reason_not_blank", "length(btrim(reason)) > 0"));
        b.HasKey(x => x.Id);
        b.Property(x => x.Reason).HasMaxLength(500).IsRequired();
        b.Property(x => x.CreatedAt).HasDefaultValueSql("now()");

        // A payment can be reversed at most once.
        b.HasIndex(x => x.PaymentId).IsUnique();
        // Daily collection report: reversals that happened in a UTC range.
        b.HasIndex(x => x.ReversedAt);

        b.HasOne(x => x.Payment)
            .WithOne(x => x.Reversal)
            .HasForeignKey<PaymentReversal>(x => x.PaymentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
