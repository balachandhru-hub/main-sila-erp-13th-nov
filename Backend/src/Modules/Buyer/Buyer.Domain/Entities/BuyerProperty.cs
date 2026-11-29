using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// A property (plant) of the buyer. Outlets belong to a property and a weekly bucket is raised per property.
    /// </summary>
    public class BuyerProperty : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        [MaxLength(50)]
        public string CompanyCode { get; set; } = string.Empty;

        [Required]
        [MaxLength(50)]
        public string PlantCode { get; set; } = string.Empty;

        [Required]
        public string PropertyName { get; set; } = string.Empty;

        /// <summary>
        /// Approval flow (type WEEKLY_BUCKET) used when the bucket of this property is frozen.
        /// The flow is a MasterApprovalFlow id; kept as a reference so a property can exist before its flow.
        /// </summary>
        public Guid? MasterApprovalFlowId { get; set; }

        // Location Master 2.1 - the plant record, general information and User Master references (all optional)
        public Guid? PlantId { get; set; }

        [MaxLength(3)]
        public string? Country { get; set; }

        [MaxLength(60)]
        public string? TimeZone { get; set; }

        [MaxLength(300)]
        public string? Address { get; set; }

        [MaxLength(300)]
        public string? Description { get; set; }

        [MaxLength(60)]
        public string? LocationCategory { get; set; }

        [MaxLength(60)]
        public string? BusinessUnit { get; set; }

        public Guid? ManagerUserId { get; set; }

        [MaxLength(20)]
        public string? ManagerUserType { get; set; }

        public Guid? ContactUserId { get; set; }

        [MaxLength(20)]
        public string? ContactUserType { get; set; }

        [MaxLength(1000)]
        public string? FieldOrigins { get; set; }
    }
}
