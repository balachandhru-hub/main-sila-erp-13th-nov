namespace Buyer.Domain.Dtos
{
    public class SilaApprovalReassignWriteDto
    {
        /// <summary>MATERIAL_PRICE | RECIPE.</summary>
        public string ReferenceType { get; set; } = string.Empty;
        public Guid ReferenceId { get; set; }
        public Guid NewApproverId { get; set; }
    }

    /// <summary>A user the current level of an approval can be handed to.</summary>
    public class SilaApprovalApproverDto
    {
        public Guid UserId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? RoleName { get; set; }
    }
}
