using System.Text.RegularExpressions;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>Plants of a company code: validation, defaults from the company code, safe deactivation and the read model.</summary>
    public static class SilaPlantRules
    {
        public const string STATUS_ACTIVE = "ACTIVE";
        public const string STATUS_INACTIVE = "INACTIVE";

        private static readonly Regex CodePattern = new(@"^[A-Za-z0-9][A-Za-z0-9_./-]*$", RegexOptions.Compiled);
        private static readonly Regex CountryPattern = new(@"^[A-Z]{2,3}$", RegexOptions.Compiled);
        private static readonly Regex CurrencyPattern = new(@"^[A-Z]{3}$", RegexOptions.Compiled);

        /// <summary>Normalizes a plant write and fills country, currency and time zone from the company code. Throws the first problem.</summary>
        public static void Normalize(SilaPlantWriteDto request, CompanyCodeMaster company)
        {
            request.PlantCode = (request.PlantCode ?? string.Empty).Trim().ToUpperInvariant();
            request.PlantName = (request.PlantName ?? string.Empty).Trim();
            request.Description = Clean(request.Description);
            request.Address = Clean(request.Address);
            request.ExternalPlantCode = Clean(request.ExternalPlantCode)?.ToUpperInvariant();
            request.IntegrationSource = Clean(request.IntegrationSource)?.ToUpperInvariant();
            request.Country = Clean(request.Country)?.ToUpperInvariant() ?? Clean(company.Country)?.ToUpperInvariant();
            request.Currency = Clean(request.Currency)?.ToUpperInvariant() ?? Clean(company.Currency)?.ToUpperInvariant();
            request.TimeZone = Clean(request.TimeZone) ?? SilaOrganizationDefaults.TimeZoneForCountry(request.Country);

            if (request.PlantCode.Length == 0 || !CodePattern.IsMatch(request.PlantCode) || request.PlantCode.Length > 50)
            {
                throw new BadRequestCustomException("Plant code is not valid.", "Enter a plant code of at most 50 letters, digits or _ . / -.");
            }

            if (request.PlantName.Length == 0 || request.PlantName.Length > 200)
            {
                throw new BadRequestCustomException("Plant name is not valid.", "Enter a plant name of at most 200 characters.");
            }

            if ((request.Description?.Length ?? 0) > 300 || (request.Address?.Length ?? 0) > 300)
            {
                throw new BadRequestCustomException("A plant field is too long.", "Shorten the description or the address.");
            }

            if (request.Country != null && !CountryPattern.IsMatch(request.Country))
            {
                throw new BadRequestCustomException("Country is not valid.", "Use a 2 or 3 letter ISO country code, for example AE.");
            }

            if (request.Currency != null && !CurrencyPattern.IsMatch(request.Currency))
            {
                throw new BadRequestCustomException("Currency is not valid.", "Use a 3 letter ISO currency code, for example AED.");
            }

            if (request.TimeZone != null && !SilaLocationConfiguration.IsKnownTimeZone(request.TimeZone))
            {
                throw new BadRequestCustomException("Unknown time zone.", "Use a time zone id such as Asia/Dubai.");
            }

            if ((request.ExternalPlantCode?.Length ?? 0) > 50 || (request.IntegrationSource?.Length ?? 0) > 40)
            {
                throw new BadRequestCustomException("A plant field is too long.", "Shorten the external plant code or the integration source.");
            }

            if (request.EffectiveFrom != null && request.EffectiveTo != null && request.EffectiveTo.Value.Date < request.EffectiveFrom.Value.Date)
            {
                throw new BadRequestCustomException("Invalid effective dates.", "The effective end date cannot be before the effective start date.");
            }
        }

        public static void Apply(SilaPlant plant, SilaPlantWriteDto request)
        {
            plant.PlantCode = request.PlantCode;
            plant.PlantName = request.PlantName;
            plant.Description = request.Description;
            plant.Country = request.Country;
            plant.Address = request.Address;
            plant.TimeZone = request.TimeZone;
            plant.Currency = request.Currency;
            plant.ExternalPlantCode = request.ExternalPlantCode;
            plant.IntegrationSource = request.IntegrationSource;
            plant.EffectiveFrom = request.EffectiveFrom;
            plant.EffectiveTo = request.EffectiveTo;
        }

        /// <summary>Why a plant cannot be deactivated or its code changed: the active properties and locations that depend on it.</summary>
        public static async Task<string?> DependenciesAsync(IRepositoryWrapper repository, Guid buyerId, SilaPlant plant, CancellationToken cancellationToken)
        {
            List<Guid> propertyIds = await repository.BuyerProperty
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && (x.PlantId == plant.Id || x.PlantCode == plant.PlantCode))
                .Select(x => x.Id)
                .ToListAsync(cancellationToken);
            if (propertyIds.Count == 0)
            {
                return null;
            }

            int locations = await repository.InventoryLocation
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && propertyIds.Contains(x.PropertyId))
                .CountAsync(cancellationToken);
            return locations > 0
                ? $"{propertyIds.Count} active property(ies) and {locations} active location(s) use plant {plant.PlantCode}."
                : $"{propertyIds.Count} active property(ies) use plant {plant.PlantCode}.";
        }

        public static async Task<List<SilaPlantDto>> ToDtosAsync(
            IRepositoryWrapper repository, Guid buyerId, List<SilaPlant> plants, CancellationToken cancellationToken)
        {
            List<Guid> companyIds = plants.Select(x => x.CompanyCodeId).Distinct().ToList();
            Dictionary<Guid, string> companies = await repository.CompanyCodeMaster
                .FindByCondition(x => x.BuyerId == buyerId && companyIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, x => x.Code, cancellationToken);
            List<string> codes = plants.Select(x => x.PlantCode).ToList();
            List<BuyerProperty> properties = await repository.BuyerProperty
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && codes.Contains(x.PlantCode))
                .ToListAsync(cancellationToken);
            List<Guid> propertyIds = properties.Select(x => x.Id).ToList();
            Dictionary<Guid, int> locationCounts = (await repository.InventoryLocation
                    .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && propertyIds.Contains(x.PropertyId))
                    .Select(x => x.PropertyId)
                    .ToListAsync(cancellationToken))
                .GroupBy(x => x)
                .ToDictionary(x => x.Key, x => x.Count());

            return plants.OrderBy(x => x.PlantCode).Select(plant =>
            {
                List<BuyerProperty> own = properties.Where(x => x.PlantCode == plant.PlantCode).ToList();
                return new SilaPlantDto
                {
                    Id = plant.Id,
                    CompanyCodeId = plant.CompanyCodeId,
                    CompanyCode = companies.TryGetValue(plant.CompanyCodeId, out string? code) ? code : string.Empty,
                    PlantCode = plant.PlantCode,
                    PlantName = plant.PlantName,
                    Description = plant.Description,
                    Country = plant.Country,
                    Address = plant.Address,
                    TimeZone = plant.TimeZone,
                    Currency = plant.Currency,
                    ExternalPlantCode = plant.ExternalPlantCode,
                    IntegrationSource = plant.IntegrationSource,
                    EffectiveFrom = plant.EffectiveFrom,
                    EffectiveTo = plant.EffectiveTo,
                    Status = plant.Status,
                    PropertyCount = own.Count,
                    LocationCount = own.Sum(x => locationCounts.TryGetValue(x.Id, out int count) ? count : 0),
                    Properties = own.Select(x => new SilaPlantPropertyDto
                    {
                        Id = x.Id,
                        PropertyName = x.PropertyName,
                        LocationCount = locationCounts.TryGetValue(x.Id, out int count) ? count : 0
                    }).ToList()
                };
            }).ToList();
        }

        private static string? Clean(string? value)
        {
            string trimmed = (value ?? string.Empty).Trim();
            return trimmed.Length == 0 ? null : trimmed;
        }
    }
}
