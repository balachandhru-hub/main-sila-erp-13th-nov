using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    /// <summary>A user's saved screen preferences (visible filter fields, saved views) of one buyer tenant, as a JSON document per scope.</summary>
    public class SilaUserPreference : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        [Required]
        public Guid UserId { get; set; }

        /// <summary>The screen the preferences belong to, such as material-flexi-filter.</summary>
        [Required]
        public string Scope { get; set; } = string.Empty;

        [Required]
        public string Payload { get; set; } = "{}";
    }
}
