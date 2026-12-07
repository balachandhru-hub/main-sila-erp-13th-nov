namespace Buyer.Domain.Dtos
{
    public class PropertyWriteDto
    {
        public string CompanyCode { get; set; } = string.Empty;
        public string PlantCode { get; set; } = string.Empty;
        public string PropertyName { get; set; } = string.Empty;

        /// <summary>
        /// Approval flow (type WEEKLY_BUCKET) used when the weekly bucket of this property is frozen.
        /// </summary>
        public Guid? MasterApprovalFlowId { get; set; }

        // Location Master 2.1. All optional: a caller that sends none behaves as before.
        /// <summary>The plant record of the company code. When sent, the plant code must match it.</summary>
        public Guid? PlantId { get; set; }
        public string? Country { get; set; }
        public string? TimeZone { get; set; }
        public string? Address { get; set; }
        public string? Description { get; set; }
        public string? LocationCategory { get; set; }
        public string? BusinessUnit { get; set; }
        /// <summary>User Master id of the location manager. Null keeps the saved value; an empty Guid clears it.</summary>
        public Guid? ManagerUserId { get; set; }
        public string? ManagerUserType { get; set; }
        public Guid? ContactUserId { get; set; }
        public string? ContactUserType { get; set; }
        public Dictionary<string, string>? FieldOrigins { get; set; }
    }
}
