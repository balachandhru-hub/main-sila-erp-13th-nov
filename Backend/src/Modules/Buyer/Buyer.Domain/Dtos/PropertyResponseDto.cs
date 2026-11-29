namespace Buyer.Domain.Dtos
{
    public class PropertyResponseDto
    {
        public Guid Id { get; set; }
        public string CompanyCode { get; set; } = string.Empty;
        public string PlantCode { get; set; } = string.Empty;
        public string PropertyName { get; set; } = string.Empty;
        public Guid? MasterApprovalFlowId { get; set; }
        public string? ApprovalName { get; set; }

        // Location Master 2.1
        public Guid? PlantId { get; set; }
        public string? PlantName { get; set; }
        public Guid? CompanyCodeId { get; set; }
        public string? Country { get; set; }
        public string? TimeZone { get; set; }
        public string? Address { get; set; }
        public string? Description { get; set; }
        public string? LocationCategory { get; set; }
        public string? BusinessUnit { get; set; }
        public Guid? ManagerUserId { get; set; }
        public string? ManagerUserType { get; set; }
        public Guid? ContactUserId { get; set; }
        public string? ContactUserType { get; set; }
        public Dictionary<string, string> FieldOrigins { get; set; } = new Dictionary<string, string>();
        public int LocationCount { get; set; }
    }
}
