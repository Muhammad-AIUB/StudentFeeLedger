using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace StudentFeeLedger.Api.Infrastructure.Data.Configurations;

// Fully qualified: a global `Program` class exists (the app entry point).
public class ProgramConfiguration : IEntityTypeConfiguration<Domain.Entities.Program>
{
    public void Configure(EntityTypeBuilder<Domain.Entities.Program> b)
    {
        b.ToTable("programs");
        b.HasKey(x => x.Id);
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.Property(x => x.CreatedAt).HasDefaultValueSql("now()");
    }
}
