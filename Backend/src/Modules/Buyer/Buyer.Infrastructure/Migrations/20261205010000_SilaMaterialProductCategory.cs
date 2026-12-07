using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>Adds the Product Category of the material master (Product Type already exists).</summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261205010000_SilaMaterialProductCategory")]
    public partial class SilaMaterialProductCategoryMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'buyersystem.item_buyer_master', N'product_category') IS NULL
    ALTER TABLE [buyersystem].[item_buyer_master] ADD [product_category] nvarchar(max) NULL;");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'buyersystem.item_buyer_master', N'product_category') IS NOT NULL
    ALTER TABLE [buyersystem].[item_buyer_master] DROP COLUMN [product_category];");
        }
    }
}
