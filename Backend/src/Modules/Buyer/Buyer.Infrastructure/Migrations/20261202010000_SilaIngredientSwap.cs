using Buyer.Infrastructure.DbContext;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Buyer.Infrastructure.Migrations
{
    /// <summary>Smart Ingredient Swap: approved substitution rules, swap audit history, location swap settings.</summary>
    [DbContext(typeof(RepositoryContext))]
    [Migration("20261202010000_SilaIngredientSwap")]
    public partial class SilaIngredientSwapMigration : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.approved_ingredient_substitution', N'U') IS NULL
BEGIN
    CREATE TABLE buyersystem.approved_ingredient_substitution (
        id uniqueidentifier NOT NULL,
        buyer_id uniqueidentifier NOT NULL,
        original_material_id uniqueidentifier NOT NULL,
        replacement_material_id uniqueidentifier NOT NULL,
        ratio decimal(18,6) NOT NULL CONSTRAINT df_approved_ingredient_substitution_ratio DEFAULT (1),
        applicable_uom nvarchar(20) NULL,
        recipe_id uniqueidentifier NULL,
        recipe_category nvarchar(120) NULL,
        cooking_method nvarchar(80) NULL,
        property_id uniqueidentifier NULL,
        location_id uniqueidentifier NULL,
        allergen_validation nvarchar(40) NOT NULL CONSTRAINT df_approved_ingredient_substitution_allergen DEFAULT (N'UNKNOWN'),
        dietary_validation nvarchar(40) NOT NULL CONSTRAINT df_approved_ingredient_substitution_dietary DEFAULT (N'UNKNOWN'),
        effective_from datetime2 NULL,
        effective_to datetime2 NULL,
        approval_status nvarchar(40) NOT NULL CONSTRAINT df_approved_ingredient_substitution_status DEFAULT (N'APPROVED'),
        notes nvarchar(500) NULL,
        created_by uniqueidentifier NULL,
        updated_by uniqueidentifier NULL,
        date_created datetime2 NOT NULL,
        date_updated datetime2 NOT NULL,
        is_active bit NOT NULL CONSTRAINT df_approved_ingredient_substitution_active DEFAULT (1),
        CONSTRAINT pk_approved_ingredient_substitution PRIMARY KEY (id),
        CONSTRAINT fk_approved_ingredient_substitution_buyer FOREIGN KEY (buyer_id) REFERENCES buyersystem.buyer_business_profile(id) ON DELETE CASCADE
    );
    CREATE INDEX ix_approved_ingredient_substitution_is_active ON buyersystem.approved_ingredient_substitution (is_active);
    CREATE INDEX ix_approved_ingredient_substitution_buyer_materials ON buyersystem.approved_ingredient_substitution (buyer_id, original_material_id, replacement_material_id);
    CREATE INDEX ix_approved_ingredient_substitution_buyer_status ON buyersystem.approved_ingredient_substitution (buyer_id, approval_status);
END

IF OBJECT_ID(N'buyersystem.ingredient_swap_record', N'U') IS NULL
BEGIN
    CREATE TABLE buyersystem.ingredient_swap_record (
        id uniqueidentifier NOT NULL,
        buyer_id uniqueidentifier NOT NULL,
        swap_number nvarchar(40) NOT NULL,
        recipe_id uniqueidentifier NOT NULL,
        original_recipe_version int NULL,
        revised_recipe_version int NULL,
        original_material_id uniqueidentifier NOT NULL,
        replacement_material_id uniqueidentifier NOT NULL,
        original_quantity decimal(18,4) NOT NULL,
        original_uom nvarchar(20) NOT NULL,
        replacement_quantity decimal(18,4) NOT NULL,
        replacement_uom nvarchar(20) NOT NULL,
        scope nvarchar(40) NOT NULL,
        property_id uniqueidentifier NULL,
        location_id uniqueidentifier NULL,
        effective_from datetime2 NULL,
        effective_to datetime2 NULL,
        reason nvarchar(500) NULL,
        original_line_cost decimal(18,4) NULL,
        replacement_line_cost decimal(18,4) NULL,
        recipe_cost_before decimal(18,4) NULL,
        recipe_cost_after decimal(18,4) NULL,
        requested_by uniqueidentifier NULL,
        approved_by uniqueidentifier NULL,
        status nvarchar(40) NOT NULL,
        proposal_id uniqueidentifier NULL,
        rule_id uniqueidentifier NULL,
        recommendation_mode nvarchar(80) NULL,
        from_ai_recommendation bit NOT NULL CONSTRAINT df_ingredient_swap_record_ai DEFAULT (0),
        evidence_json nvarchar(1000) NULL,
        bulk_batch_id uniqueidentifier NULL,
        created_by uniqueidentifier NULL,
        updated_by uniqueidentifier NULL,
        date_created datetime2 NOT NULL,
        date_updated datetime2 NOT NULL,
        is_active bit NOT NULL CONSTRAINT df_ingredient_swap_record_active DEFAULT (1),
        CONSTRAINT pk_ingredient_swap_record PRIMARY KEY (id),
        CONSTRAINT fk_ingredient_swap_record_buyer FOREIGN KEY (buyer_id) REFERENCES buyersystem.buyer_business_profile(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX ix_ingredient_swap_record_buyer_number ON buyersystem.ingredient_swap_record (buyer_id, swap_number);
    CREATE INDEX ix_ingredient_swap_record_is_active ON buyersystem.ingredient_swap_record (is_active);
    CREATE INDEX ix_ingredient_swap_record_buyer_status ON buyersystem.ingredient_swap_record (buyer_id, status);
    CREATE INDEX ix_ingredient_swap_record_buyer_recipe ON buyersystem.ingredient_swap_record (buyer_id, recipe_id);
END

IF OBJECT_ID(N'buyersystem.location_ingredient_swap_settings', N'U') IS NULL
BEGIN
    CREATE TABLE buyersystem.location_ingredient_swap_settings (
        id uniqueidentifier NOT NULL,
        buyer_id uniqueidentifier NOT NULL,
        location_id uniqueidentifier NULL,
        ai_ingredient_swap_enabled bit NOT NULL CONSTRAINT df_location_swap_ai DEFAULT (1),
        temporary_substitution_enabled bit NOT NULL CONSTRAINT df_location_swap_temp DEFAULT (1),
        location_specific_swap_enabled bit NOT NULL CONSTRAINT df_location_swap_loc DEFAULT (1),
        permanent_swap_enabled bit NOT NULL CONSTRAINT df_location_swap_perm DEFAULT (1),
        approved_substitutes_only bit NOT NULL CONSTRAINT df_location_swap_approved_only DEFAULT (0),
        recipe_approval_required bit NOT NULL CONSTRAINT df_location_swap_approval DEFAULT (1),
        default_replacement_scope nvarchar(40) NOT NULL CONSTRAINT df_location_swap_scope DEFAULT (N'TEMPORARY'),
        low_stock_alerts bit NOT NULL CONSTRAINT df_location_swap_low DEFAULT (1),
        zero_stock_alerts bit NOT NULL CONSTRAINT df_location_swap_zero DEFAULT (1),
        predicted_shortage_alerts bit NOT NULL CONSTRAINT df_location_swap_pred DEFAULT (1),
        ingredient_swap_recommendations bit NOT NULL CONSTRAINT df_location_swap_rec DEFAULT (1),
        consolidated_stock_alerts bit NOT NULL CONSTRAINT df_location_swap_cons DEFAULT (1),
        notification_frequency_minutes int NOT NULL CONSTRAINT df_location_swap_freq DEFAULT (30),
        responsible_roles nvarchar(500) NULL,
        escalation_rules nvarchar(500) NULL,
        created_by uniqueidentifier NULL,
        updated_by uniqueidentifier NULL,
        date_created datetime2 NOT NULL,
        date_updated datetime2 NOT NULL,
        is_active bit NOT NULL CONSTRAINT df_location_swap_active DEFAULT (1),
        CONSTRAINT pk_location_ingredient_swap_settings PRIMARY KEY (id),
        CONSTRAINT fk_location_ingredient_swap_settings_buyer FOREIGN KEY (buyer_id) REFERENCES buyersystem.buyer_business_profile(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX ix_location_ingredient_swap_settings_buyer_location ON buyersystem.location_ingredient_swap_settings (buyer_id, location_id) WHERE location_id IS NOT NULL;
    CREATE UNIQUE INDEX ix_location_ingredient_swap_settings_buyer_default ON buyersystem.location_ingredient_swap_settings (buyer_id) WHERE location_id IS NULL;
    CREATE INDEX ix_location_ingredient_swap_settings_is_active ON buyersystem.location_ingredient_swap_settings (is_active);
END
");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'buyersystem.location_ingredient_swap_settings', N'U') IS NOT NULL DROP TABLE buyersystem.location_ingredient_swap_settings;
IF OBJECT_ID(N'buyersystem.ingredient_swap_record', N'U') IS NOT NULL DROP TABLE buyersystem.ingredient_swap_record;
IF OBJECT_ID(N'buyersystem.approved_ingredient_substitution', N'U') IS NOT NULL DROP TABLE buyersystem.approved_ingredient_substitution;
");
        }
    }
}
