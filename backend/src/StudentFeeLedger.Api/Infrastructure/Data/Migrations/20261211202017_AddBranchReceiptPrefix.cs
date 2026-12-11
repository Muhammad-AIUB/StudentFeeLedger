using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudentFeeLedger.Api.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBranchReceiptPrefix : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_branch_receipt_counters_last_number",
                table: "branch_receipt_counters");

            migrationBuilder.AddColumn<int>(
                name: "receipt_prefix",
                table: "branch_receipt_counters",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Backfill for branches that already exist. Every branch gets a counter row, then a unique prefix
            // (100, 101, ... in branch-id order). The unique index and range check below are added only after this,
            // so a failure (e.g. more than 900 branches) aborts the whole migration and rolls it back.
            migrationBuilder.Sql(@"
INSERT INTO branch_receipt_counters (branch_id, last_number)
SELECT b.id, 0 FROM branches b
WHERE NOT EXISTS (SELECT 1 FROM branch_receipt_counters c WHERE c.branch_id = b.id);

UPDATE branch_receipt_counters c
SET receipt_prefix = r.prefix
FROM (SELECT branch_id, 99 + ROW_NUMBER() OVER (ORDER BY branch_id) AS prefix FROM branch_receipt_counters) r
WHERE c.branch_id = r.branch_id;

-- Never hand out a number that an existing payment already carries under the new prefix.
UPDATE branch_receipt_counters c
SET last_number = GREATEST(c.last_number, COALESCE((
    SELECT MAX(substr(p.receipt_number, 4)::int) FROM payments p
    WHERE p.branch_id = c.branch_id AND substr(p.receipt_number, 1, 3) = c.receipt_prefix::text), 0));");

            migrationBuilder.CreateIndex(
                name: "ix_branch_receipt_counters_receipt_prefix",
                table: "branch_receipt_counters",
                column: "receipt_prefix",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_branch_receipt_counters_last_number",
                table: "branch_receipt_counters",
                sql: "last_number >= 0 AND last_number <= 9999999");

            migrationBuilder.AddCheckConstraint(
                name: "ck_branch_receipt_counters_prefix_range",
                table: "branch_receipt_counters",
                sql: "receipt_prefix BETWEEN 100 AND 999");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_branch_receipt_counters_receipt_prefix",
                table: "branch_receipt_counters");

            migrationBuilder.DropCheckConstraint(
                name: "ck_branch_receipt_counters_last_number",
                table: "branch_receipt_counters");

            migrationBuilder.DropCheckConstraint(
                name: "ck_branch_receipt_counters_prefix_range",
                table: "branch_receipt_counters");

            migrationBuilder.DropColumn(
                name: "receipt_prefix",
                table: "branch_receipt_counters");

            migrationBuilder.AddCheckConstraint(
                name: "ck_branch_receipt_counters_last_number",
                table: "branch_receipt_counters",
                sql: "last_number >= 0");
        }
    }
}
