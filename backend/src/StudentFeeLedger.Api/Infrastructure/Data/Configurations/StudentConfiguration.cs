using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class StudentConfiguration : IEntityTypeConfiguration<Student>
{
    public void Configure(EntityTypeBuilder<Student> b)
    {
        b.ToTable("students", t =>
        {
            t.HasCheckConstraint("ck_students_discount_percent_range", "discount_percent >= 0 AND discount_percent <= 100");
            t.HasCheckConstraint("ck_students_totals_non_negative", "total_fee >= 0 AND total_discount >= 0 AND total_payable >= 0");
            t.HasCheckConstraint("ck_students_total_payable_matches", "total_payable = total_fee - total_discount");
        });
        b.HasKey(x => x.Id);
        b.Property(x => x.StudentCode).HasMaxLength(30).IsRequired();
        b.Property(x => x.Name).HasMaxLength(150).IsRequired();
        b.Property(x => x.Mobile).HasMaxLength(20).IsRequired();
        b.Property(x => x.DiscountPercent).HasPrecision(5, 2);
        b.Property(x => x.CreatedAt).HasDefaultValueSql("now()");

        b.HasIndex(x => x.StudentCode).IsUnique();
        b.HasIndex(x => x.Mobile);
        b.HasIndex(x => x.Name);
        b.HasIndex(x => x.BranchId);
        b.HasIndex(x => x.ProgramId);

        b.HasOne(x => x.Branch)
            .WithMany(x => x.Students)
            .HasForeignKey(x => x.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasOne(x => x.Program)
            .WithMany(x => x.Students)
            .HasForeignKey(x => x.ProgramId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
