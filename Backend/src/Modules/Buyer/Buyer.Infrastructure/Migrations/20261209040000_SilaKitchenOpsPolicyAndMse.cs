using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>
    /// Location kitchen operations policies + MSE discrepancy fields for automatic shortage enquiries.
    /// Additive and re-runnable; existing locations and stock-count enquiries stay valid.
    /// </summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261209040000_SilaKitchenOpsPolicyAndMse")]
    public partial class SilaKitchenOpsPolicyAndMseMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'buyersystem.inventory_location', N'kitchen_ops_policy_json') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [kitchen_ops_policy_json] nvarchar(max) NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'automatic_mse_enabled') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [automatic_mse_enabled] bit NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'shortage_qty_tolerance') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [shortage_qty_tolerance] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'shortage_pct_tolerance') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [shortage_pct_tolerance] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'shortage_financial_tolerance') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [shortage_financial_tolerance] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'shortage_threshold_logic') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [shortage_threshold_logic] nvarchar(10) NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'physical_count_required_for_mse') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [physical_count_required_for_mse] bit NULL;
IF COL_LENGTH(N'buyersystem.inventory_location', N'pr_validation_on_shortage') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [pr_validation_on_shortage] bit NULL;
");

            migrationBuilder.Sql(@"
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'discrepancy_reference') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [discrepancy_reference] nvarchar(200) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'trigger_source') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [trigger_source] nvarchar(60) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'expected_qty') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [expected_qty] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'physical_qty') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [physical_qty] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'theoretical_consumption') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [theoretical_consumption] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'variance_percent') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [variance_percent] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'variance_value') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [variance_value] decimal(18,4) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'reconciliation_period') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [reconciliation_period] nvarchar(80) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'policy_snapshot_json') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [policy_snapshot_json] nvarchar(max) NULL;
IF COL_LENGTH(N'buyersystem.stock_shortage_enquiry', N'evidence_json') IS NULL
    ALTER TABLE [buyersystem].[stock_shortage_enquiry] ADD [evidence_json] nvarchar(max) NULL;
");

            migrationBuilder.Sql(@"
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'ix_stock_shortage_enquiry_buyer_id_discrepancy_reference'
      AND object_id = OBJECT_ID(N'buyersystem.stock_shortage_enquiry'))
BEGIN
    CREATE UNIQUE INDEX [ix_stock_shortage_enquiry_buyer_id_discrepancy_reference]
        ON [buyersystem].[stock_shortage_enquiry] ([buyer_id], [discrepancy_reference])
        WHERE [discrepancy_reference] IS NOT NULL AND [is_active] = 1;
END
");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'ix_stock_shortage_enquiry_buyer_id_discrepancy_reference'
      AND object_id = OBJECT_ID(N'buyersystem.stock_shortage_enquiry'))
    DROP INDEX [ix_stock_shortage_enquiry_buyer_id_discrepancy_reference] ON [buyersystem].[stock_shortage_enquiry];
");
        }
    }
}
