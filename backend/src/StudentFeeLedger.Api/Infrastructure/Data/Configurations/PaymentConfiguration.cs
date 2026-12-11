using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> b)
    {
        b.ToTable("payments", t =>
        {
            t.HasCheckConstraint("ck_payments_amount_positive", "amount > 0");
            t.HasCheckConstraint("ck_payments_receipt_number_format", "receipt_number ~ '^[0-9]{10}$'");
        });
        b.HasKey(x => x.Id);
        b.Property(x => x.ReceiptNumber).HasMaxLength(10).IsFixedLength().IsRequired();
        b.Property(x => x.CreatedAt).HasDefaultValueSql("now()");

        // Receipt numbers are unique per branch.
        b.HasIndex(x => new { x.BranchId, x.ReceiptNumber }).IsUnique();
        // Daily collection report: payments of a branch in a UTC range (= one Dhaka day).
        b.HasIndex(x => new { x.BranchId, x.ReceivedAt });
        // Student ledger.
        b.HasIndex(x => x.StudentId);

        b.HasOne(x => x.Student)
            .WithMany(x => x.Payments)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasOne(x => x.Branch)
            .WithMany(x => x.Payments)
            .HasForeignKey(x => x.BranchId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
