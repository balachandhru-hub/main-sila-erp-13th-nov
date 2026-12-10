using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>
    /// Adds venue rent on culinary events so Overview hire cost can feed Event P&amp;L as a direct expense.
    /// Additive and re-runnable.
    /// </summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261210010000_SilaCulinaryEventVenueRent")]
    public partial class SilaCulinaryEventVenueRentMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.sila_culinary_event', N'U') IS NOT NULL
AND COL_LENGTH(N'buyersystem.sila_culinary_event', N'venue_rent') IS NULL
    ALTER TABLE [buyersystem].[sila_culinary_event] ADD [venue_rent] decimal(18,4) NULL;
");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.sila_culinary_event', N'U') IS NOT NULL
AND COL_LENGTH(N'buyersystem.sila_culinary_event', N'venue_rent') IS NOT NULL
    ALTER TABLE [buyersystem].[sila_culinary_event] DROP COLUMN [venue_rent];
");
        }
    }
}
