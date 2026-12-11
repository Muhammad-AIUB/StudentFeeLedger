using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudentFeeLedger.Api.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBranchNameUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Case-insensitive, matching the API's own duplicate check. EF's model cannot express an expression
            // index, so it is plain SQL and the model snapshot is unchanged. Fails (and rolls back) if existing
            // branches already share a name ignoring case.
            migrationBuilder.Sql("CREATE UNIQUE INDEX ix_branches_name_lower ON branches (lower(name));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_branches_name_lower;");
        }
    }
}
