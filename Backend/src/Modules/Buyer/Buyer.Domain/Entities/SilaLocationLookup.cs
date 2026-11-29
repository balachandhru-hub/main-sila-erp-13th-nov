using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>
    /// A small configurable list of the Location Master: location categories, business units and the overrides of the
    /// location type templates. One table keeps the three lists on one maintenance path.
    /// </summary>
    public class SilaLocationLookup : BaseModel
    {
        public const string KIND_CATEGORY = "CATEGORY";
        public const string KIND_BUSINESS_UNIT = "BUSINESS_UNIT";
        public const string KIND_LOCATION_TYPE = "LOCATION_TYPE";

        /// <summary>A storage location added by the user; the code is "PLANTCODE:STORAGECODE" so one code can exist per plant.</summary>
        public const string KIND_STORAGE_LOCATION = "STORAGE_LOCATION";

        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        [MaxLength(20)]
        public string Kind { get; set; } = string.Empty;

        [Required]
        [MaxLength(40)]
        public string Code { get; set; } = string.Empty;

        [Required]
        [MaxLength(120)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(300)]
        public string? Description { get; set; }

        /// <summary>JSON of a location type template override; empty for categories and business units.</summary>
        public string? ConfigJson { get; set; }
    }
}
