using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>Per user and tenant screen preferences (Flexi Filter layout and saved views). Additive and re-runnable.</summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261209020000_SilaUserPreference")]
    public partial class SilaUserPreferenceMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.sila_user_preference', N'U') IS NULL
BEGIN
    CREATE TABLE [buyersystem].[sila_user_preference] (
        [id] uniqueidentifier NOT NULL,
        [buyer_id] uniqueidentifier NOT NULL,
        [user_id] uniqueidentifier NOT NULL,
        [scope] nvarchar(80) NOT NULL,
        [payload] nvarchar(max) NOT NULL,
        [date_created] datetime2 NOT NULL,
        [date_updated] datetime2 NOT NULL,
        [created_by] uniqueidentifier NOT NULL,
        [updated_by] uniqueidentifier NOT NULL,
        [is_active] bit NOT NULL,
        CONSTRAINT [pk_sila_user_preference] PRIMARY KEY ([id]),
        CONSTRAINT [fk_sila_user_preference_buyer_business_profile_buyer_id] FOREIGN KEY ([buyer_id]) REFERENCES [buyersystem].[buyer_business_profile] ([id]) ON DELETE CASCADE
    );
    CREATE INDEX [ix_sila_user_preference_is_active] ON [buyersystem].[sila_user_preference] ([is_active]);
    CREATE UNIQUE INDEX [ix_sila_user_preference_buyer_id_user_id_scope] ON [buyersystem].[sila_user_preference] ([buyer_id], [user_id], [scope]);
END");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("IF OBJECT_ID(N'buyersystem.sila_user_preference', N'U') IS NOT NULL DROP TABLE [buyersystem].[sila_user_preference];");
        }
    }
}
