using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>
    /// Proof photos of stock movements (waste, damage, count variance, transfers, goods issues) and the requested-for and
    /// receiving person names of an inter-outlet transfer. Additive and re-runnable.
    /// </summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261209010000_SilaInventoryEvidenceAndTransferPeople")]
    public partial class SilaInventoryEvidenceAndTransferPeopleMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            foreach (string column in new[] { "requested_for_name", "receiving_person_name" })
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.internal_transfer_order', N'{column}') IS NULL
    ALTER TABLE [buyersystem].[internal_transfer_order] ADD [{column}] nvarchar(200) NULL;");
            }

            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.inventory_evidence', N'U') IS NULL
BEGIN
    CREATE TABLE [buyersystem].[inventory_evidence] (
        [id] uniqueidentifier NOT NULL,
        [buyer_id] uniqueidentifier NOT NULL,
        [reference_type] nvarchar(40) NOT NULL,
        [reference_id] uniqueidentifier NOT NULL,
        [file_path] nvarchar(max) NOT NULL,
        [file_name] nvarchar(max) NOT NULL,
        [note] nvarchar(max) NULL,
        [date_created] datetime2 NOT NULL,
        [date_updated] datetime2 NOT NULL,
        [created_by] uniqueidentifier NOT NULL,
        [updated_by] uniqueidentifier NOT NULL,
        [is_active] bit NOT NULL,
        CONSTRAINT [pk_inventory_evidence] PRIMARY KEY ([id]),
        CONSTRAINT [fk_inventory_evidence_buyer_business_profile_buyer_id] FOREIGN KEY ([buyer_id]) REFERENCES [buyersystem].[buyer_business_profile] ([id]) ON DELETE CASCADE
    );
    CREATE INDEX [ix_inventory_evidence_is_active] ON [buyersystem].[inventory_evidence] ([is_active]);
    CREATE INDEX [ix_inventory_evidence_buyer_id_reference_type_reference_id] ON [buyersystem].[inventory_evidence] ([buyer_id], [reference_type], [reference_id]);
END");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("IF OBJECT_ID(N'buyersystem.inventory_evidence', N'U') IS NOT NULL DROP TABLE [buyersystem].[inventory_evidence];");
            foreach (string column in new[] { "requested_for_name", "receiving_person_name" })
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.internal_transfer_order', N'{column}') IS NOT NULL
    ALTER TABLE [buyersystem].[internal_transfer_order] DROP COLUMN [{column}];");
            }
        }
    }
}
