namespace Buyer.Domain.Dtos
{
    /// <summary>A location type template: what a location of the type defaults to and which capabilities it starts with.</summary>
    public class SilaLocationTypeTemplateDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        /// <summary>PROPERTY, STORE, OUTLET or VENUE: the structural type the location is saved as.</summary>
        public string BaseType { get; set; } = string.Empty;
        /// <summary>COMPANY_CODE for a property, PROPERTY for every other type.</summary>
        public string ParentType { get; set; } = string.Empty;
        public string DefaultCategory { get; set; } = string.Empty;
        public string DefaultBusinessUnit { get; set; } = string.Empty;
        /// <summary>BEVERAGE, FOOD, TOBACCO or GENERAL for a STORE.</summary>
        public string? DefaultStoreCategory { get; set; }
        /// <summary>Capability keys switched on when a location of the type is created.</summary>
        public List<string> Capabilities { get; set; } = new List<string>();
        /// <summary>Operational features the type usually needs (batch, expiry, FEFO...): shown as recommendations.</summary>
        public List<string> Features { get; set; } = new List<string>();
        /// <summary>NOT_APPLICABLE, OPTIONAL or REQUIRED.</summary>
        public string StorageLocation { get; set; } = "OPTIONAL";
        public int SortOrder { get; set; }
        public bool IsActive { get; set; } = true;
        /// <summary>True when the buyer saved changes to the built-in template.</summary>
        public bool IsCustomized { get; set; }
    }

    public class SilaLocationLookupDto
    {
        public Guid? Id { get; set; }
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;
        /// <summary>True for a value the location type templates suggest that is not saved yet.</summary>
        public bool IsSuggested { get; set; }
    }

    public class SilaLocationLookupWriteDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool? IsActive { get; set; }
    }

    public class SilaPlantStorageLocationWriteDto
    {
        public string Code { get; set; } = string.Empty;
        public string? Name { get; set; }
    }

    public class SilaPlantDto
    {
        public Guid Id { get; set; }
        public Guid CompanyCodeId { get; set; }
        public string CompanyCode { get; set; } = string.Empty;
        public string PlantCode { get; set; } = string.Empty;
        public string PlantName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Country { get; set; }
        public string? Address { get; set; }
        public string? TimeZone { get; set; }
        public string? Currency { get; set; }
        public string? ExternalPlantCode { get; set; }
        public string? IntegrationSource { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
        public string Status { get; set; } = "ACTIVE";
        public int PropertyCount { get; set; }
        public int LocationCount { get; set; }
        public List<SilaPlantPropertyDto> Properties { get; set; } = new List<SilaPlantPropertyDto>();
    }

    public class SilaPlantPropertyDto
    {
        public Guid Id { get; set; }
        public string PropertyName { get; set; } = string.Empty;
        public int LocationCount { get; set; }
    }

    /// <summary>Creates or updates a plant. The company code of an existing plant never changes through this contract.</summary>
    public class SilaPlantWriteDto
    {
        public string PlantCode { get; set; } = string.Empty;
        public string PlantName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Country { get; set; }
        public string? Address { get; set; }
        public string? TimeZone { get; set; }
        public string? Currency { get; set; }
        public string? ExternalPlantCode { get; set; }
        public string? IntegrationSource { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class SilaUserLookupDto
    {
        public Guid UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        /// <summary>CLOUD: the tenant user of the cloud and mobile apps.</summary>
        public string UserType { get; set; } = "CLOUD";
        public string? RoleName { get; set; }
        public string? Designation { get; set; }
        public string? MobileNumber { get; set; }
        public string? TelephoneNumber { get; set; }
        public bool IsActive { get; set; } = true;
    }

    public class SilaOrganizationDefaultsRequestDto
    {
        /// <summary>Location type template code, e.g. MAIN_STORE or PROPERTY.</summary>
        public string? LocationTypeCode { get; set; }
        public Guid? CompanyCodeId { get; set; }
        public Guid? PlantId { get; set; }
        public Guid? PropertyId { get; set; }
        public string? LocationName { get; set; }
        public string? StorageLocationCode { get; set; }
        public string? StorageLocationName { get; set; }
        public Guid? ContactUserId { get; set; }
    }

    /// <summary>A defaulted value with its origin (DEFAULT or INHERITED).</summary>
    public class SilaDefaultValueDto
    {
        public string? Value { get; set; }
        public string Origin { get; set; } = "DEFAULT";
        public string? Source { get; set; }
    }

    public class SilaOrganizationDefaultsDto
    {
        public SilaLocationTypeTemplateDto? Template { get; set; }
        public string ParentType { get; set; } = string.Empty;
        public Guid? CompanyCodeId { get; set; }
        public string? CompanyCode { get; set; }
        public string? CompanyName { get; set; }
        public Guid? PlantId { get; set; }
        public string? PlantCode { get; set; }
        public string? PlantName { get; set; }
        public Guid? PropertyId { get; set; }
        public string? PropertyName { get; set; }
        public string? Country { get; set; }
        public string? Currency { get; set; }
        public SilaDefaultValueDto Category { get; set; } = new SilaDefaultValueDto();
        public SilaDefaultValueDto BusinessUnit { get; set; } = new SilaDefaultValueDto();
        public SilaDefaultValueDto TimeZone { get; set; } = new SilaDefaultValueDto();
        public SilaDefaultValueDto Address { get; set; } = new SilaDefaultValueDto();
        public SilaDefaultValueDto Description { get; set; } = new SilaDefaultValueDto();
        public SilaUserLookupDto? ContactUser { get; set; }
        /// <summary>The business unit and category of the template exist in the master data (false: only suggested).</summary>
        public bool CategoryExists { get; set; }
        public bool BusinessUnitExists { get; set; }
        /// <summary>The timezone of the country is ambiguous or unknown and has to be selected.</summary>
        public bool TimeZoneRequired { get; set; }
        public List<string> Warnings { get; set; } = new List<string>();
    }

    public class SilaOrganizationImpactDto
    {
        public string Subject { get; set; } = string.Empty;
        public bool Blocked { get; set; }
        public List<SilaOrganizationImpactItemDto> Items { get; set; } = new List<SilaOrganizationImpactItemDto>();
        public string? Summary { get; set; }
    }

    public class SilaOrganizationImpactItemDto
    {
        public string Area { get; set; } = string.Empty;
        public int Count { get; set; }
        public bool Blocking { get; set; }
        public string Detail { get; set; } = string.Empty;
    }

    public class SilaOrganizationRemediationDto
    {
        public DateTime GeneratedOn { get; set; }
        public int ErrorCount { get; set; }
        public int WarningCount { get; set; }
        public List<SilaOrganizationRemediationItemDto> Items { get; set; } = new List<SilaOrganizationRemediationItemDto>();
    }

    public class SilaOrganizationRemediationItemDto
    {
        public string Code { get; set; } = string.Empty;
        public string Severity { get; set; } = "WARNING";
        public string EntityType { get; set; } = string.Empty;
        public Guid? EntityId { get; set; }
        public string Reference { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
    }

    public class SilaLocationRecommendationDto
    {
        public string Key { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Detail { get; set; } = string.Empty;
        /// <summary>CAPABILITY, FEATURE, CATEGORY, BUSINESS_UNIT, MISSING_CONFIGURATION, DUPLICATE or ORGANIZATION.</summary>
        public string Kind { get; set; } = string.Empty;
        public string Severity { get; set; } = "INFO";
        /// <summary>When set, applying the recommendation switches this capability on.</summary>
        public string? CapabilityKey { get; set; }
    }
}
