namespace Buyer.Domain.Dtos
{
    /// <summary>A storage location a material is, or can be, stocked at, with the plant it belongs to.</summary>
    public class SilaMaterialLocationDto
    {
        public Guid LocationId { get; set; }
        public string LocationCode { get; set; } = string.Empty;
        public string LocationName { get; set; } = string.Empty;
        public string? LocationType { get; set; }
        public Guid PropertyId { get; set; }
        public string PlantCode { get; set; } = string.Empty;
        public string? PropertyName { get; set; }
        /// <summary>The material is stocked (active) at the location.</summary>
        public bool Assigned { get; set; }
        /// <summary>On hand at the location now; a location with stock cannot be removed.</summary>
        public decimal OnHandQty { get; set; }
    }

    /// <summary>The full set of storage locations a material is stocked at.</summary>
    public class SilaMaterialStockingWriteDto
    {
        public List<Guid> LocationIds { get; set; } = new();
    }
}
