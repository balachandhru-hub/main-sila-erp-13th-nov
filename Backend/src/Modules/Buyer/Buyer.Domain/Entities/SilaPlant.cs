using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// A plant of a company code. A property of the buyer is assigned to a plant through its plant code; the property keeps
    /// its own company code and plant code columns, which the ERP integrations read.
    /// </summary>
    public class SilaPlant : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        public Guid CompanyCodeId { get; set; }

        [Required]
        [MaxLength(50)]
        public string PlantCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(200)]
        public string PlantName { get; set; } = string.Empty;

        [MaxLength(300)]
        public string? Description { get; set; }

        [MaxLength(3)]
        public string? Country { get; set; }

        [MaxLength(300)]
        public string? Address { get; set; }

        [MaxLength(60)]
        public string? TimeZone { get; set; }

        [MaxLength(3)]
        public string? Currency { get; set; }

        [MaxLength(50)]
        public string? ExternalPlantCode { get; set; }

        [MaxLength(40)]
        public string? IntegrationSource { get; set; }

        public DateTime? EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        /// <summary>ACTIVE or INACTIVE.</summary>
        [Required]
        [MaxLength(20)]
        public string Status { get; set; } = "ACTIVE";
    }
}
