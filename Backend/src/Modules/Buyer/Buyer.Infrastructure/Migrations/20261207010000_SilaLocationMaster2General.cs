using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>
    /// Location Master 2.0: general information, capabilities and organization assignment of an inventory location.
    /// Every column is nullable and added only when missing, so existing locations and transactions are untouched.
    /// </summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261207010000_SilaLocationMaster2General")]
    public partial class SilaLocationMaster2GeneralMigration : Migration
    {
        private static readonly string[] Columns =
        {
            "short_name", "location_category", "business_unit", "location_manager", "contact_person", "contact_details", "address", "time_zone", "operating_calendar", "opening_time", "closing_time", "effective_from", "effective_to", "receiving_enabled", "procurement_enabled", "goods_issue_enabled", "recipe_enabled", "menu_engineering_enabled", "production_enabled", "pos_enabled", "waste_management_enabled", "ai_intelligence_enabled", "purchasing_organization", "purchasing_group", "department", "controlling_area", "valuation_area", "default_currency"
        };

        private static void AddColumn(MigrationBuilder migrationBuilder, string column, string type)
        {
            migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.inventory_location', N'{column}') IS NULL
    ALTER TABLE [buyersystem].[inventory_location] ADD [{column}] {type} NULL;");
        }

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            AddColumn(migrationBuilder, "short_name", "nvarchar(40)");
            AddColumn(migrationBuilder, "location_category", "nvarchar(60)");
            AddColumn(migrationBuilder, "business_unit", "nvarchar(60)");
            AddColumn(migrationBuilder, "location_manager", "nvarchar(120)");
            AddColumn(migrationBuilder, "contact_person", "nvarchar(120)");
            AddColumn(migrationBuilder, "contact_details", "nvarchar(200)");
            AddColumn(migrationBuilder, "address", "nvarchar(300)");
            AddColumn(migrationBuilder, "time_zone", "nvarchar(60)");
            AddColumn(migrationBuilder, "operating_calendar", "nvarchar(60)");
            AddColumn(migrationBuilder, "opening_time", "nvarchar(5)");
            AddColumn(migrationBuilder, "closing_time", "nvarchar(5)");
            AddColumn(migrationBuilder, "effective_from", "datetime2");
            AddColumn(migrationBuilder, "effective_to", "datetime2");
            AddColumn(migrationBuilder, "receiving_enabled", "bit");
            AddColumn(migrationBuilder, "procurement_enabled", "bit");
            AddColumn(migrationBuilder, "goods_issue_enabled", "bit");
            AddColumn(migrationBuilder, "recipe_enabled", "bit");
            AddColumn(migrationBuilder, "menu_engineering_enabled", "bit");
            AddColumn(migrationBuilder, "production_enabled", "bit");
            AddColumn(migrationBuilder, "pos_enabled", "bit");
            AddColumn(migrationBuilder, "waste_management_enabled", "bit");
            AddColumn(migrationBuilder, "ai_intelligence_enabled", "bit");
            AddColumn(migrationBuilder, "purchasing_organization", "nvarchar(20)");
            AddColumn(migrationBuilder, "purchasing_group", "nvarchar(20)");
            AddColumn(migrationBuilder, "department", "nvarchar(60)");
            AddColumn(migrationBuilder, "controlling_area", "nvarchar(20)");
            AddColumn(migrationBuilder, "valuation_area", "nvarchar(20)");
            AddColumn(migrationBuilder, "default_currency", "nvarchar(3)");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            foreach (string column in Columns)
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.inventory_location', N'{column}') IS NOT NULL
    ALTER TABLE [buyersystem].[inventory_location] DROP COLUMN [{column}];");
            }
        }
    }
}
