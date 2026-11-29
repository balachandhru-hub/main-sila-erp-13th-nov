using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>Adds the descriptions of the material group, product type and product category codes.</summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261206010000_SilaMaterialClassDescriptions")]
    public partial class SilaMaterialClassDescriptionsMigration : Migration
    {
        private static readonly string[] Columns =
        {
            "material_group_description", "product_type_description", "product_category_description"
        };

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            foreach (string column in Columns)
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.item_buyer_master', N'{column}') IS NULL
    ALTER TABLE [buyersystem].[item_buyer_master] ADD [{column}] nvarchar(max) NULL;");
            }
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            foreach (string column in Columns)
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.item_buyer_master', N'{column}') IS NOT NULL
    ALTER TABLE [buyersystem].[item_buyer_master] DROP COLUMN [{column}];");
            }
        }
    }
}
