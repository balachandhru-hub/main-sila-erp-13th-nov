using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// Audit trail for every Quick Swap / Bulk Swap / proactive recommendation action. Historical rows are never deleted.
    /// Temporary and location-specific swaps live here without overwriting the approved master recipe BOM until a permanent version is created.
    /// </summary>
    public class IngredientSwapRecord : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        [MaxLength(40)]
        public string SwapNumber { get; set; } = string.Empty;

        [Required]
        public Guid RecipeId { get; set; }

        public int? OriginalRecipeVersion { get; set; }

        public int? RevisedRecipeVersion { get; set; }

        [Required]
        public Guid OriginalMaterialId { get; set; }

        [Required]
        public Guid ReplacementMaterialId { get; set; }

        public decimal OriginalQuantity { get; set; }

        [MaxLength(20)]
        public string OriginalUom { get; set; } = string.Empty;

        public decimal ReplacementQuantity { get; set; }

        [MaxLength(20)]
        public string ReplacementUom { get; set; } = string.Empty;

        /// <summary>TEMPORARY | LOCATION | PERMANENT</summary>
        [Required]
        [MaxLength(40)]
        public string Scope { get; set; } = "PERMANENT";

        public Guid? PropertyId { get; set; }

        public Guid? LocationId { get; set; }

        public DateTime? EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        [MaxLength(500)]
        public string? Reason { get; set; }

        public decimal? OriginalLineCost { get; set; }

        public decimal? ReplacementLineCost { get; set; }

        public decimal? RecipeCostBefore { get; set; }

        public decimal? RecipeCostAfter { get; set; }

        public Guid? RequestedBy { get; set; }

        public Guid? ApprovedBy { get; set; }

        /// <summary>DRAFT | PENDING_APPROVAL | ACTIVE | REJECTED | EXPIRED | CANCELLED | RESTORED</summary>
        [Required]
        [MaxLength(40)]
        public string Status { get; set; } = "DRAFT";

        public Guid? ProposalId { get; set; }

        public Guid? RuleId { get; set; }

        [MaxLength(80)]
        public string? RecommendationMode { get; set; }

        public bool FromAiRecommendation { get; set; }

        [MaxLength(1000)]
        public string? EvidenceJson { get; set; }

        public Guid? BulkBatchId { get; set; }
    }
}
