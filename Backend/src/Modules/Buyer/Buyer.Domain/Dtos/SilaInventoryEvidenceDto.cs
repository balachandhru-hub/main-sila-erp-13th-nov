namespace Buyer.Domain.Dtos
{
    /// <summary>A stored proof photo of a stock movement.</summary>
    public class SilaInventoryEvidenceDto
    {
        public Guid Id { get; set; }
        public string ReferenceType { get; set; } = string.Empty;
        public Guid ReferenceId { get; set; }
        public string FileName { get; set; } = string.Empty;
        public string? Note { get; set; }
        public DateTime DateCreated { get; set; }
        public Guid CreatedBy { get; set; }
    }

    public class SilaInventoryEvidenceUploadDto
    {
        public string ReferenceType { get; set; } = string.Empty;
        public Guid ReferenceId { get; set; }
        public string? Note { get; set; }
        public string FileName { get; set; } = string.Empty;
        public byte[] Content { get; set; } = Array.Empty<byte>();
    }
}
