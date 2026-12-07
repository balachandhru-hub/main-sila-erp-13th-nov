using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>Proof of a stock movement: a photo taken or uploaded for a waste, damage, count variance, transfer or goods issue.</summary>
    public class InventoryEvidence : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        /// <summary>ADJUSTMENT, STOCK_COUNT, GOODS_ISSUE or ITO.</summary>
        [Required]
        public string ReferenceType { get; set; } = string.Empty;

        [Required]
        public Guid ReferenceId { get; set; }

        [Required]
        public string FilePath { get; set; } = string.Empty;

        [Required]
        public string FileName { get; set; } = string.Empty;

        public string? Note { get; set; }
    }
}
