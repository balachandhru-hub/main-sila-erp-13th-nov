using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// Location-level Recipe Configuration and Alerts for proactive AI ingredient swap. Tenant defaults use LocationId = null.
    /// </summary>
    public class LocationIngredientSwapSettings : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        /// <summary>Null = tenant default.</summary>
        public Guid? LocationId { get; set; }

        public bool AiIngredientSwapEnabled { get; set; } = true;

        public bool TemporarySubstitutionEnabled { get; set; } = true;

        public bool LocationSpecificSwapEnabled { get; set; } = true;

        public bool PermanentSwapEnabled { get; set; } = true;

        public bool ApprovedSubstitutesOnly { get; set; }

        public bool RecipeApprovalRequired { get; set; } = true;

        /// <summary>TEMPORARY | LOCATION | PERMANENT</summary>
        [MaxLength(40)]
        public string DefaultReplacementScope { get; set; } = "TEMPORARY";

        public bool LowStockAlerts { get; set; } = true;

        public bool ZeroStockAlerts { get; set; } = true;

        public bool PredictedShortageAlerts { get; set; } = true;

        public bool IngredientSwapRecommendations { get; set; } = true;

        public bool ConsolidatedStockAlerts { get; set; } = true;

        /// <summary>Minutes between scheduled monitoring runs for this location (fallback).</summary>
        public int NotificationFrequencyMinutes { get; set; } = 30;

        [MaxLength(500)]
        public string? ResponsibleRoles { get; set; }

        [MaxLength(500)]
        public string? EscalationRules { get; set; }
    }
}
