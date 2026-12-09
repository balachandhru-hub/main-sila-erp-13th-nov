namespace Buyer.Domain.Dtos
{
    /// <summary>An Item Master material with its inventory fields, approved price, price status and UOM conversions.</summary>
    public class SilaMaterialDto
    {
        public Guid Id { get; set; }
        public string MaterialCode { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string? MaterialGroup { get; set; }
        public string BaseUom { get; set; } = string.Empty;
        /// <summary>Approved cost per base unit.</summary>
        public decimal? UnitCost { get; set; }
        public string? Currency { get; set; }
        public string? Barcode { get; set; }
        public bool IsInventoryItem { get; set; }
        /// <summary>STOCK | NON_STOCK | SERVICE.</summary>
        public string? InventoryType { get; set; }
        public bool BatchManaged { get; set; }
        public bool ExpiryManaged { get; set; }
        public int? ShelfLifeDays { get; set; }
        public bool SerialManaged { get; set; }
        public decimal? StandardPrice { get; set; }
        public decimal? MovingAveragePrice { get; set; }
        /// <summary>APPROVED | MISSING | PENDING_APPROVAL.</summary>
        public string PriceStatus { get; set; } = string.Empty;
        /// <summary>The price change waiting for approval, if any.</summary>
        public Guid? PendingPriceChangeId { get; set; }
        public decimal? ProposedUnitCost { get; set; }
        public string? ProposedPriceUom { get; set; }
        public List<SilaUomConversionDto> Conversions { get; set; } = new();

        /// <summary>ERP (created by an ERP pull) | ITEM_MASTER.</summary>
        public string Source { get; set; } = string.Empty;
        public DateTime UpdatedAt { get; set; }

        /// <summary>Price unit of the last approved price change (the base unit when none).</summary>
        public string? ApprovedPriceUom { get; set; }
        public DateTime? PriceApprovedOn { get; set; }
        public string? CompanyCode { get; set; }

        /// <summary>S (standard price set) | V (moving average price set) | null.</summary>
        public string? PriceControl { get; set; }
        public string? ValuationClass { get; set; }

        /// <summary>Item Master product type.</summary>
        public string? MaterialType { get; set; }

        /// <summary>Item Master material group, shown as the category.</summary>
        public string? Category { get; set; }
        public string? AlternateUom { get; set; }
        public string? OrderUom { get; set; }

        /// <summary>SAP plants this material is assigned to (from MaterialPlantAssignment).</summary>
        public List<string> PlantCodes { get; set; } = new();

        /// <summary>Property names for PlantCodes when mapped on BuyerProperty.</summary>
        public List<string> PlantPropertyNames { get; set; } = new();

        /// <summary>Hospitality Product Category (ERP value or predicted from the name).</summary>
        public string? ProductCategory { get; set; }

        /// <summary>Description of the material group code.</summary>
        public string? MaterialGroupDescription { get; set; }

        /// <summary>Description of the product type code (ERP text or the standard SAP name).</summary>
        public string? ProductTypeDescription { get; set; }

        /// <summary>Description of the product category code.</summary>
        public string? ProductCategoryDescription { get; set; }

        /// <summary>Product Type (ERP value or predicted from the name); same as MaterialType.</summary>
        public string? ProductType { get; set; }

        /// <summary>Plant codes (distinct) of the storage locations the material is stocked at.</summary>
        public List<string> Plants { get; set; } = new();

        /// <summary>Storage locations the material is stocked at, active rows only.</summary>
        public List<SilaMaterialLocationDto> StorageLocations { get; set; } = new();
    }
}
