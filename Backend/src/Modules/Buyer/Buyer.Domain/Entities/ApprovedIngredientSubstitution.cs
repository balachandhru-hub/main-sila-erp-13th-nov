using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// Tenant-approved substitution rule: original material may be replaced by another at a given ratio under optional
    /// recipe / category / property / location / cooking-method constraints. Not automatically reversible.
    /// </summary>
    public class ApprovedIngredientSubstitution : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        public Guid OriginalMaterialId { get; set; }

        [Required]
        public Guid ReplacementMaterialId { get; set; }

        /// <summary>Replacement qty = original qty * Ratio (e.g. 0.8 means 100 g → 80 g).</summary>
        [Required]
        public decimal Ratio { get; set; } = 1m;

        [MaxLength(20)]
        public string? ApplicableUom { get; set; }

        public Guid? RecipeId { get; set; }

        [MaxLength(120)]
        public string? RecipeCategory { get; set; }

        [MaxLength(80)]
        public string? CookingMethod { get; set; }

        public Guid? PropertyId { get; set; }

        public Guid? LocationId { get; set; }

        [MaxLength(40)]
        public string AllergenValidation { get; set; } = "UNKNOWN";

        [MaxLength(40)]
        public string DietaryValidation { get; set; } = "UNKNOWN";

        public DateTime? EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        /// <summary>DRAFT | APPROVED | INACTIVE</summary>
        [Required]
        [MaxLength(40)]
        public string ApprovalStatus { get; set; } = "APPROVED";

        [MaxLength(500)]
        public string? Notes { get; set; }
    }
}
