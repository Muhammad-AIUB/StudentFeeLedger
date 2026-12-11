using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StudentFeeLedger.Api.Domain.Entities;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

public class StudentCourseConfiguration : IEntityTypeConfiguration<StudentCourse>
{
    public void Configure(EntityTypeBuilder<StudentCourse> b)
    {
        b.ToTable("student_courses", t =>
        {
            t.HasCheckConstraint("ck_student_courses_amounts", "fee_snapshot >= 0 AND discount_amount >= 0 AND discount_amount <= fee_snapshot");
            t.HasCheckConstraint("ck_student_courses_payable_matches", "payable_amount = fee_snapshot - discount_amount");
        });
        b.HasKey(x => x.Id);
        b.Property(x => x.CourseNameSnapshot).HasMaxLength(200).IsRequired();

        // A student takes a course at most once.
        b.HasIndex(x => new { x.StudentId, x.CourseId }).IsUnique();
        b.HasIndex(x => x.CourseId);

        b.HasOne(x => x.Student)
            .WithMany(x => x.Courses)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        b.HasOne(x => x.Course)
            .WithMany()
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
