using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>
    /// Location Master 2.1: plants of a company code, configurable location categories, business units and location type
    /// templates, and the property and location columns for User Master references and field origins.
    /// Additive and re-runnable: tables are created when missing, columns added when missing, and the plants are filled from
    /// the plant codes the existing properties already carry (a property keeps its company code, plant code and id).
    /// </summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261208010000_SilaLocationMaster21Organization")]
    public partial class SilaLocationMaster21OrganizationMigration : Migration
    {
        private static readonly (string Table, string Column, string Type)[] NewColumns =
        {
            ("buyer_property", "plant_id", "uniqueidentifier"),
            ("buyer_property", "country", "nvarchar(3)"),
            ("buyer_property", "time_zone", "nvarchar(60)"),
            ("buyer_property", "address", "nvarchar(300)"),
            ("buyer_property", "description", "nvarchar(300)"),
            ("buyer_property", "location_category", "nvarchar(60)"),
            ("buyer_property", "business_unit", "nvarchar(60)"),
            ("buyer_property", "manager_user_id", "uniqueidentifier"),
            ("buyer_property", "manager_user_type", "nvarchar(20)"),
            ("buyer_property", "contact_user_id", "uniqueidentifier"),
            ("buyer_property", "contact_user_type", "nvarchar(20)"),
            ("buyer_property", "field_origins", "nvarchar(1000)"),
            ("inventory_location", "location_type_code", "nvarchar(40)"),
            ("inventory_location", "manager_user_id", "uniqueidentifier"),
            ("inventory_location", "manager_user_type", "nvarchar(20)"),
            ("inventory_location", "contact_user_id", "uniqueidentifier"),
            ("inventory_location", "contact_user_type", "nvarchar(20)"),
            ("inventory_location", "physical_address", "nvarchar(300)"),
            ("inventory_location", "field_origins", "nvarchar(1000)"),
        };

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            foreach ((string table, string column, string type) in NewColumns)
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.{table}', N'{column}') IS NULL
    ALTER TABLE [buyersystem].[{table}] ADD [{column}] {type} NULL;");
            }

            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.sila_plant', N'U') IS NULL
BEGIN
    CREATE TABLE [buyersystem].[sila_plant] (
        [id] uniqueidentifier NOT NULL,
        [buyer_id] uniqueidentifier NOT NULL,
        [company_code_id] uniqueidentifier NOT NULL,
        [plant_code] nvarchar(50) NOT NULL,
        [plant_name] nvarchar(200) NOT NULL,
        [description] nvarchar(300) NULL,
        [country] nvarchar(3) NULL,
        [address] nvarchar(300) NULL,
        [time_zone] nvarchar(60) NULL,
        [currency] nvarchar(3) NULL,
        [external_plant_code] nvarchar(50) NULL,
        [integration_source] nvarchar(40) NULL,
        [effective_from] datetime2 NULL,
        [effective_to] datetime2 NULL,
        [status] nvarchar(20) NOT NULL,
        [date_created] datetime2 NOT NULL,
        [date_updated] datetime2 NOT NULL,
        [created_by] uniqueidentifier NOT NULL,
        [updated_by] uniqueidentifier NOT NULL,
        [is_active] bit NOT NULL,
        CONSTRAINT [pk_sila_plant] PRIMARY KEY ([id]),
        CONSTRAINT [fk_sila_plant_buyer_business_profile_buyer_id] FOREIGN KEY ([buyer_id]) REFERENCES [buyersystem].[buyer_business_profile] ([id]) ON DELETE CASCADE
    );
    CREATE INDEX [ix_sila_plant_is_active] ON [buyersystem].[sila_plant] ([is_active]);
    CREATE UNIQUE INDEX [ix_sila_plant_buyer_id_plant_code] ON [buyersystem].[sila_plant] ([buyer_id], [plant_code]);
    CREATE INDEX [ix_sila_plant_company_code_id] ON [buyersystem].[sila_plant] ([company_code_id]);
END");

            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.sila_location_lookup', N'U') IS NULL
BEGIN
    CREATE TABLE [buyersystem].[sila_location_lookup] (
        [id] uniqueidentifier NOT NULL,
        [buyer_id] uniqueidentifier NOT NULL,
        [kind] nvarchar(20) NOT NULL,
        [code] nvarchar(40) NOT NULL,
        [name] nvarchar(120) NOT NULL,
        [description] nvarchar(300) NULL,
        [config_json] nvarchar(max) NULL,
        [date_created] datetime2 NOT NULL,
        [date_updated] datetime2 NOT NULL,
        [created_by] uniqueidentifier NOT NULL,
        [updated_by] uniqueidentifier NOT NULL,
        [is_active] bit NOT NULL,
        CONSTRAINT [pk_sila_location_lookup] PRIMARY KEY ([id]),
        CONSTRAINT [fk_sila_location_lookup_buyer_business_profile_buyer_id] FOREIGN KEY ([buyer_id]) REFERENCES [buyersystem].[buyer_business_profile] ([id]) ON DELETE CASCADE
    );
    CREATE INDEX [ix_sila_location_lookup_is_active] ON [buyersystem].[sila_location_lookup] ([is_active]);
    CREATE UNIQUE INDEX [ix_sila_location_lookup_buyer_id_kind_code] ON [buyersystem].[sila_location_lookup] ([buyer_id], [kind], [code]);
END");

            // One plant per existing plant code, under the company code the property already names. Properties whose company
            // code is not in the Company Code Master are left alone and reported by the remediation report.
            migrationBuilder.Sql(@"
INSERT INTO [buyersystem].[sila_plant]
    ([id], [buyer_id], [company_code_id], [plant_code], [plant_name], [country], [currency], [status], [date_created], [date_updated], [created_by], [updated_by], [is_active])
SELECT NEWID(), x.[buyer_id], x.[company_code_id], x.[plant_code], x.[plant_name], x.[country], x.[currency], N'ACTIVE', SYSUTCDATETIME(), SYSUTCDATETIME(),
       CAST('00000000-0000-0000-0000-000000000000' AS uniqueidentifier), CAST('00000000-0000-0000-0000-000000000000' AS uniqueidentifier), 1
FROM (
    SELECT p.[buyer_id], c.[id] AS company_code_id, p.[plant_code],
           COALESCE(NULLIF(LTRIM(RTRIM(p.[property_name])), N''), p.[plant_code]) AS plant_name,
           CASE WHEN LEN(c.[country]) BETWEEN 2 AND 3 THEN c.[country] END AS country,
           CASE WHEN LEN(c.[currency]) = 3 THEN c.[currency] END AS currency,
           ROW_NUMBER() OVER (PARTITION BY p.[buyer_id], p.[plant_code] ORDER BY p.[date_created]) AS rn
    FROM [buyersystem].[buyer_property] p
    JOIN [buyersystem].[company_code_master] c ON c.[buyer_id] = p.[buyer_id] AND c.[code] = p.[company_code] AND c.[is_active] = 1
    WHERE p.[is_active] = 1
) x
WHERE x.rn = 1
  AND NOT EXISTS (SELECT 1 FROM [buyersystem].[sila_plant] e WHERE e.[buyer_id] = x.[buyer_id] AND e.[plant_code] = x.[plant_code]);");

            migrationBuilder.Sql(@"
UPDATE p SET p.[plant_id] = pl.[id]
FROM [buyersystem].[buyer_property] p
JOIN [buyersystem].[sila_plant] pl ON pl.[buyer_id] = p.[buyer_id] AND pl.[plant_code] = p.[plant_code]
JOIN [buyersystem].[company_code_master] c ON c.[id] = pl.[company_code_id] AND c.[code] = p.[company_code]
WHERE p.[plant_id] IS NULL;");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("IF OBJECT_ID(N'buyersystem.sila_location_lookup', N'U') IS NOT NULL DROP TABLE [buyersystem].[sila_location_lookup];");
            migrationBuilder.Sql("IF OBJECT_ID(N'buyersystem.sila_plant', N'U') IS NOT NULL DROP TABLE [buyersystem].[sila_plant];");
            foreach ((string table, string column, string _) in NewColumns)
            {
                migrationBuilder.Sql($@"
IF COL_LENGTH(N'buyersystem.{table}', N'{column}') IS NOT NULL
    ALTER TABLE [buyersystem].[{table}] DROP COLUMN [{column}];");
            }
        }
    }
}
