using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using SharedKernel.ExceptionHandler;

namespace Buyer.Tests.Shared
{
    public class SilaLocationMaster21Tests
    {
        [Fact]
        public void Catalog_HasTheSeventeenTemplatesAndOnlyPropertyHasACompanyCodeParent()
        {
            Assert.Equal(17, SilaLocationTypeCatalog.Defaults.Count);
            Assert.Equal(17, SilaLocationTypeCatalog.Defaults.Select(x => x.Code).Distinct().Count());
            Assert.Single(SilaLocationTypeCatalog.Defaults, x => x.ParentType == SilaLocationTypeCatalog.PARENT_COMPANY_CODE);
            Assert.Equal(SilaLocationTypeCatalog.PROPERTY, SilaLocationTypeCatalog.Defaults.Single(x => x.ParentType == SilaLocationTypeCatalog.PARENT_COMPANY_CODE).Code);
        }

        [Fact]
        public void Catalog_ColdStoreCarriesBatchExpiryFefoAndTemperature()
        {
            SilaLocationTypeTemplateDto cold = SilaLocationTypeCatalog.Defaults.Single(x => x.Code == "COLD_STORE");
            Assert.Contains("Batch management", cold.Features);
            Assert.Contains("Expiry tracking", cold.Features);
            Assert.Contains("FEFO picking", cold.Features);
            Assert.Contains("Temperature monitoring", cold.Features);
            Assert.Contains("Shelf-life alerts", cold.Features);
        }

        [Fact]
        public void Catalog_OverrideReplacesBuiltInValuesAndASpoiledOverrideIsIgnored()
        {
            SilaLocationLookup good = new()
            {
                Code = "KITCHEN", IsActive = true,
                ConfigJson = SilaLocationTypeCatalog.ToJson(new SilaLocationTypeCatalog.Override
                {
                    DefaultBusinessUnit = "Culinary", Capabilities = new List<string> { "RECIPE", "NOT_A_CAPABILITY" }, StorageLocation = "REQUIRED"
                })
            };
            SilaLocationLookup bad = new() { Code = "BAR", IsActive = false, ConfigJson = "{not json" };

            List<SilaLocationTypeTemplateDto> merged = SilaLocationTypeCatalog.Merge(new[] { good, bad });

            SilaLocationTypeTemplateDto kitchen = merged.Single(x => x.Code == "KITCHEN");
            Assert.Equal("Culinary", kitchen.DefaultBusinessUnit);
            Assert.Equal(new[] { "RECIPE" }, kitchen.Capabilities);
            Assert.Equal("REQUIRED", kitchen.StorageLocation);
            Assert.True(kitchen.IsCustomized);
            SilaLocationTypeTemplateDto bar = merged.Single(x => x.Code == "BAR");
            Assert.False(bar.IsActive);
            Assert.Equal("Bar", bar.DefaultCategory);
        }

        [Theory]
        [InlineData("AE", "Asia/Dubai")]
        [InlineData("ARE", "Asia/Dubai")]
        [InlineData("IN", "Asia/Kolkata")]
        [InlineData("US", null)]
        [InlineData("", null)]
        public void TimeZone_ComesFromTheCountryOnly(string country, string? expected)
        {
            Assert.Equal(expected, SilaOrganizationDefaults.TimeZoneForCountry(country));
        }

        [Fact]
        public void Address_JoinsPartsWithoutEmptyOrRepeatedParts()
        {
            string plant = SilaOrganizationDefaults.PlantLabel("1060", "Dubai");
            string storage = SilaOrganizationDefaults.StorageLabel("FL01", null);

            Assert.Equal("Main Store, Burj Hotel, Plant 1060 (Dubai), Storage Location FL01",
                SilaOrganizationDefaults.GenerateAddress("Main Store", "Burj Hotel", plant, storage));
            Assert.Equal("Burj Hotel, Plant 1060 (Dubai)", SilaOrganizationDefaults.GenerateAddress("Burj Hotel", "Burj Hotel", plant, null));
            Assert.Equal("Main Store - Burj Hotel", SilaOrganizationDefaults.GenerateDescription("Main Store", "Burj Hotel", ""));
            Assert.DoesNotContain("null", SilaOrganizationDefaults.GenerateAddress("null", "undefined", "", null));
        }

        [Fact]
        public void Origins_RoundTripAndDropUnknownValues()
        {
            string? json = SilaOrganizationDefaults.WriteOrigins(new Dictionary<string, string>
            {
                ["timeZone"] = SilaOrganizationDefaults.ORIGIN_INHERITED,
                ["address"] = "SOMETHING_ELSE"
            });

            Dictionary<string, string> read = SilaOrganizationDefaults.ReadOrigins(json);
            Assert.Single(read);
            Assert.Equal(SilaOrganizationDefaults.ORIGIN_INHERITED, read["timeZone"]);
            Assert.Empty(SilaOrganizationDefaults.ReadOrigins("{broken"));
            Assert.Null(SilaOrganizationDefaults.WriteOrigins(new Dictionary<string, string>()));
        }

        private static CompanyCodeMaster Company() => new() { Id = Guid.NewGuid(), Code = "1000", Name = "SILA", Country = "AE", Currency = "AED" };

        [Fact]
        public void Plant_DefaultsCountryCurrencyAndTimeZoneFromTheCompanyCode()
        {
            SilaPlantWriteDto request = new() { PlantCode = " 1060 ", PlantName = "Dubai" };

            SilaPlantRules.Normalize(request, Company());

            Assert.Equal("1060", request.PlantCode);
            Assert.Equal("AE", request.Country);
            Assert.Equal("AED", request.Currency);
            Assert.Equal("Asia/Dubai", request.TimeZone);
        }

        [Fact]
        public void Plant_ExplicitValuesWinOverTheCompanyCodeDefaults()
        {
            SilaPlantWriteDto request = new() { PlantCode = "1070", PlantName = "Mumbai", Country = "in", Currency = "inr", TimeZone = "Asia/Kolkata" };

            SilaPlantRules.Normalize(request, Company());

            Assert.Equal("IN", request.Country);
            Assert.Equal("INR", request.Currency);
            Assert.Equal("Asia/Kolkata", request.TimeZone);
        }

        [Theory]
        [InlineData("", "Name", null, null)]
        [InlineData("1060", "", null, null)]
        [InlineData("10 60", "Name", null, null)]
        [InlineData("1060", "Name", "United Arab", null)]
        [InlineData("1060", "Name", "AE", "DIRHAM")]
        public void Plant_RejectsInvalidInput(string code, string name, string? country, string? currency)
        {
            SilaPlantWriteDto request = new() { PlantCode = code, PlantName = name, Country = country, Currency = currency };

            Assert.Throws<BadRequestCustomException>(() => SilaPlantRules.Normalize(request, Company()));
        }

        [Fact]
        public void Plant_RejectsAnEndDateBeforeTheStartDate()
        {
            SilaPlantWriteDto request = new()
            {
                PlantCode = "1060", PlantName = "Dubai", EffectiveFrom = new DateTime(2026, 5, 1), EffectiveTo = new DateTime(2026, 4, 1)
            };

            Assert.Throws<BadRequestCustomException>(() => SilaPlantRules.Normalize(request, Company()));
        }

        [Fact]
        public void LocationWrite_RejectsPropertyAsAnOperationalLocationType()
        {
            SilaLocationWriteDto request = new() { LocationTypeCode = SilaLocationTypeCatalog.PROPERTY };

            SilaLocationIssue? issue = SilaLocationConfiguration.CheckGeneral(request);

            Assert.NotNull(issue);
            Assert.Contains("property", issue!.Description, StringComparison.OrdinalIgnoreCase);
        }

        [Fact]
        public void LocationWrite_AcceptsAKnownTemplateAndRejectsAnUnknownOne()
        {
            Assert.Null(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { LocationTypeCode = "cold_store" }));
            Assert.NotNull(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { LocationTypeCode = "SPACESHIP" }));
        }

        [Fact]
        public void LocationWrite_OutletIsNeverRequired()
        {
            Guid propertyId = Guid.NewGuid();
            Guid parentId = Guid.NewGuid();
            SilaLocationContext context = new()
            {
                Properties = new Dictionary<Guid, BuyerProperty> { [propertyId] = new BuyerProperty { Id = propertyId } },
                Locations = new List<InventoryLocation>
                {
                    new() { Id = parentId, PropertyId = propertyId, IsActive = true, LocationType = "VENUE", LocationCode = "FH", LocationName = "Hotel" }
                }
            };
            SilaLocationWriteDto bar = new()
            {
                LocationCode = "FH10B", LocationName = "Above 21 Bar", PropertyId = propertyId, LocationType = "OUTLET",
                LocationTypeCode = "BAR", ParentLocationId = parentId, OutletId = null
            };

            Assert.Null(SilaLocationRules.Check(bar, null, context));

            bar.ParentLocationId = null;
            Assert.Null(SilaLocationRules.Check(bar, null, context));
            Assert.Null(bar.OutletId);
        }

        [Theory]
        [InlineData(" fl10 ", "FL10")]
        [InlineData("Lux-Store", "LUX-STORE")]
        public void StorageCode_IsTrimmedAndUpperCased(string input, string expected)
        {
            Assert.Equal(expected, SilaLocationRules.NormalizeStorageCode(input));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("   ")]
        [InlineData("FL 10")]
        [InlineData("PLANT:FL10")]
        [InlineData("ABCDEFGHIJKLMNOPQRSTU")]
        public void StorageCode_RejectsEmptySpacedColonAndLongCodes(string? input)
        {
            Assert.Throws<BadRequestCustomException>(() => SilaLocationRules.NormalizeStorageCode(input));
        }

        [Fact]
        public void LocationWrite_ManagerKeepsOnNullAndClearsOnEmptyGuid()
        {
            Guid manager = Guid.NewGuid();
            InventoryLocation location = new() { ManagerUserId = manager, ManagerUserType = "CLOUD" };

            SilaLocationConfiguration.Apply(location, new SilaLocationWriteDto());
            Assert.Equal(manager, location.ManagerUserId);

            SilaLocationConfiguration.Apply(location, new SilaLocationWriteDto { ManagerUserId = Guid.Empty });
            Assert.Null(location.ManagerUserId);
            Assert.Null(location.ManagerUserType);
        }

        [Fact]
        public void Users_SearchByNameEmailAndUserName()
        {
            List<SilaUserLookupDto> users = new()
            {
                new SilaUserLookupDto { UserId = Guid.NewGuid(), Name = "Asha Rao", UserName = "asha", Email = "asha@sila.test" },
                new SilaUserLookupDto { UserId = Guid.NewGuid(), Name = "Ben Cole", UserName = "bcole", Email = "ben@kitchen.test" }
            };

            Assert.Single(SilaOrganizationUsers.Search(users, "rao", 10));
            Assert.Single(SilaOrganizationUsers.Search(users, "KITCHEN", 10));
            Assert.Single(SilaOrganizationUsers.Search(users, "bcole", 10));
            Assert.Equal(2, SilaOrganizationUsers.Search(users, "", 10).Count);
        }
    }
}
