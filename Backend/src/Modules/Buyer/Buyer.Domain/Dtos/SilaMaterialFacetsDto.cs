namespace Buyer.Domain.Dtos
{
    /// <summary>The matching total of the material master list and the counts behind its filters.</summary>
    public class SilaMaterialFacetsDto
    {
        /// <summary>Materials matching every filter, so the screen can page through large catalogs.</summary>
        public int Total { get; set; }
        public List<SilaMaterialFacetValueDto> Categories { get; set; } = new();
        public List<SilaMaterialFacetValueDto> Types { get; set; } = new();
        public List<SilaMaterialFacetValueDto> Groups { get; set; } = new();
    }

    public class SilaMaterialFacetValueDto
    {
        public string Value { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int Count { get; set; }
        /// <summary>A material of the value, to help to name a material group.</summary>
        public string? Sample { get; set; }
    }
}
