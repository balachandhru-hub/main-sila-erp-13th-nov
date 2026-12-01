namespace Buyer.Domain.Dtos
{
    /// <summary>
    /// The Flexi Filter criteria of the material master beyond search, price status and the group / category / type codes.
    /// Lists are comma separated codes (OR inside a field); different fields combine with AND.
    /// </summary>
    public class SilaMaterialAdvancedFilterDto
    {
        public string? CompanyCode { get; set; }

        /// <summary>Plant codes of the properties whose locations stock the material.</summary>
        public string? Plant { get; set; }

        /// <summary>Integration source of the material (FIVE_S4 pull, Excel import, empty for Item Master entries).</summary>
        public string? Source { get; set; }

        public string? BaseUom { get; set; }

        /// <summary>Only materials without any plant or storage location assignment.</summary>
        public bool NoPlant { get; set; }

        /// <summary>
        /// Comma separated fields whose list is excluded instead of included:
        /// materialGroup, productCategory, productType, companyCode, plant, source, baseUom.
        /// </summary>
        public string? Exclude { get; set; }

        public string? MaterialCode { get; set; }

        /// <summary>contains (default) | equals | startsWith | endsWith | isEmpty | isNotEmpty.</summary>
        public string? MaterialCodeOp { get; set; }

        public string? Description { get; set; }

        public string? DescriptionOp { get; set; }

        public decimal? MinPrice { get; set; }

        public decimal? MaxPrice { get; set; }

        public DateTime? CreatedFrom { get; set; }

        public DateTime? CreatedTo { get; set; }

        public DateTime? ModifiedFrom { get; set; }

        public DateTime? ModifiedTo { get; set; }
    }

    /// <summary>One page of the values a Flexi Filter dropdown can pick from.</summary>
    public class SilaMaterialLookupDto
    {
        public int Total { get; set; }
        public List<SilaMaterialFacetValueDto> Items { get; set; } = new();
    }

    public class SilaMaterialCountDto
    {
        public int Total { get; set; }
    }
}
