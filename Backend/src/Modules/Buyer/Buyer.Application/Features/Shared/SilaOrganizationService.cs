using System.Text.Json;
using Buyer.Application.Contracts;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Location Master 2.1: plants of a company code, the location type templates, categories and business units, the defaults
    /// engine, the user lookup, the impact assessment, the migration remediation report and the recommendations of a location
    /// type. Every method is scoped to the organization of the caller.
    /// </summary>
    public interface ISilaOrganizationService
    {
        Task<List<SilaLocationTypeTemplateDto>> GetLocationTypesAsync(Guid organizationId, CancellationToken cancellationToken);
        Task<SilaLocationTypeTemplateDto> UpdateLocationTypeAsync(Guid organizationId, string code, SilaLocationTypeTemplateDto request, CancellationToken cancellationToken);
        Task<List<SilaLocationLookupDto>> GetLookupsAsync(Guid organizationId, string kind, CancellationToken cancellationToken);
        Task<SilaLocationLookupDto> CreateLookupAsync(Guid organizationId, string kind, SilaLocationLookupWriteDto request, CancellationToken cancellationToken);
        Task<List<SilaPlantDto>> GetPlantsAsync(Guid organizationId, Guid? companyCodeId, string? search, string? status, CancellationToken cancellationToken);
        Task<SilaPlantDto> CreatePlantAsync(Guid organizationId, Guid userId, Guid companyCodeId, SilaPlantWriteDto request, CancellationToken cancellationToken);
        Task<SilaPlantDto> UpdatePlantAsync(Guid organizationId, Guid userId, Guid plantId, SilaPlantWriteDto request, CancellationToken cancellationToken);
        Task<SilaPlantDto> SetPlantStatusAsync(Guid organizationId, Guid userId, Guid plantId, bool active, CancellationToken cancellationToken);
        Task ActivateLocationAsync(Guid organizationId, Guid locationId, CancellationToken cancellationToken);
        Task<List<string>> GetPlantHistoryAsync(Guid organizationId, Guid plantId, CancellationToken cancellationToken);
        Task<List<string>> GetStorageLocationsAsync(Guid organizationId, Guid plantId, CancellationToken cancellationToken);
        Task<string> CreateStorageLocationAsync(Guid organizationId, Guid plantId, SilaPlantStorageLocationWriteDto request, CancellationToken cancellationToken);
        Task<SilaOrganizationDefaultsDto> GetDefaultsAsync(Guid organizationId, SilaOrganizationDefaultsRequestDto request, CancellationToken cancellationToken);
        Task<List<SilaUserLookupDto>> GetUsersAsync(Guid organizationId, string? search, List<Guid>? ids, int limit, CancellationToken cancellationToken);
        Task<SilaOrganizationImpactDto> GetImpactAsync(Guid organizationId, string subject, Guid? locationId, Guid? propertyId, Guid? plantId, string? newCode, CancellationToken cancellationToken);
        Task<SilaOrganizationRemediationDto> GetRemediationAsync(Guid organizationId, CancellationToken cancellationToken);
        Task<List<SilaLocationRecommendationDto>> GetRecommendationsAsync(Guid organizationId, string typeCode, CancellationToken cancellationToken);
    }

    public class SilaOrganizationService : ISilaOrganizationService
    {
        public const string REF_PLANT = "SILA_PLANT";

        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IIdentityApiClient _identityApiClient;

        public SilaOrganizationService(IRepositoryWrapper repository, ILoggerManager logger, IIdentityApiClient identityApiClient)
        {
            _repository = repository;
            _logger = logger;
            _identityApiClient = identityApiClient;
        }

        private async Task<BuyerBusinessProfile> GetBuyerAsync(Guid organizationId)
        {
            BuyerBusinessProfile? buyer = await _repository.BuyerBusinessProfile
                .FindFirstByConditionAsync(x => x.OrganizationId == organizationId && x.IsActive);
            if (buyer == null)
            {
                _logger.LogError($"Buyer not found. OrganizationId: {organizationId}");
                throw new NotFoundCustomException("Buyer not found.", "No active buyer exists for this organization.");
            }

            return buyer;
        }

        public async Task<List<SilaLocationTypeTemplateDto>> GetLocationTypesAsync(Guid organizationId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            List<SilaLocationLookup> overrides = await _repository.SilaLocationLookup
                .FindByCondition(x => x.BuyerId == buyer.Id && x.Kind == SilaLocationLookup.KIND_LOCATION_TYPE)
                .ToListAsync(cancellationToken);
            return SilaLocationTypeCatalog.Merge(overrides);
        }

        public async Task<SilaLocationTypeTemplateDto> UpdateLocationTypeAsync(
            Guid organizationId, string code, SilaLocationTypeTemplateDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            string key = (code ?? string.Empty).Trim().ToUpperInvariant();
            SilaLocationTypeTemplateDto? builtIn = SilaLocationTypeCatalog.Defaults.FirstOrDefault(x => x.Code == key);
            if (builtIn == null)
            {
                throw new NotFoundCustomException("Location type not found.", "Select a location type from the list.");
            }

            if (key == SilaLocationTypeCatalog.PROPERTY && request.IsActive == false)
            {
                throw new BadRequestCustomException("Property cannot be switched off.", "The property template is the base of the hierarchy.");
            }

            if (request.StorageLocation != null && request.StorageLocation != SilaLocationTypeCatalog.STORAGE_NOT_APPLICABLE
                && request.StorageLocation != SilaLocationTypeCatalog.STORAGE_OPTIONAL && request.StorageLocation != SilaLocationTypeCatalog.STORAGE_REQUIRED)
            {
                throw new BadRequestCustomException("Invalid storage rule.", "Use NOT_APPLICABLE, OPTIONAL or REQUIRED.");
            }

            string? invalidCapability = request.Capabilities.FirstOrDefault(x => !SilaLocationConfiguration.CapabilityKeys.Contains(x));
            if (invalidCapability != null)
            {
                throw new BadRequestCustomException("Unknown capability.", $"{invalidCapability} is not a location capability.");
            }

            SilaLocationLookup? row = await _repository.SilaLocationLookup.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.Kind == SilaLocationLookup.KIND_LOCATION_TYPE && x.Code == key);
            string json = SilaLocationTypeCatalog.ToJson(new SilaLocationTypeCatalog.Override
            {
                DefaultCategory = request.DefaultCategory,
                DefaultBusinessUnit = request.DefaultBusinessUnit,
                DefaultStoreCategory = request.DefaultStoreCategory,
                Capabilities = request.Capabilities,
                Features = request.Features,
                StorageLocation = request.StorageLocation
            });
            if (row == null)
            {
                row = new SilaLocationLookup
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyer.Id,
                    Kind = SilaLocationLookup.KIND_LOCATION_TYPE,
                    Code = key,
                    Name = builtIn.Name,
                    ConfigJson = json,
                    IsActive = request.IsActive
                };
                _repository.SilaLocationLookup.Create(row);
            }
            else
            {
                row.ConfigJson = json;
                row.IsActive = request.IsActive;
                _repository.SilaLocationLookup.Update(row);
            }

            await _repository.SaveAsync();
            _logger.LogInfo($"Location type template saved. Code: {key}, BuyerId: {buyer.Id}");
            return (await GetLocationTypesAsync(organizationId, cancellationToken)).First(x => x.Code == key);
        }

        private static string NormalizeKind(string? kind)
        {
            string key = (kind ?? string.Empty).Trim().ToUpperInvariant();
            if (key == "CATEGORY" || key == "CATEGORIES")
            {
                return SilaLocationLookup.KIND_CATEGORY;
            }

            if (key == "BUSINESS_UNIT" || key == "BUSINESS-UNIT" || key == "BUSINESS-UNITS" || key == "BUSINESSUNIT")
            {
                return SilaLocationLookup.KIND_BUSINESS_UNIT;
            }

            throw new BadRequestCustomException("Unknown lookup.", "Use category or business-unit.");
        }

        public async Task<List<SilaLocationLookupDto>> GetLookupsAsync(Guid organizationId, string kind, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            string lookupKind = NormalizeKind(kind);
            List<SilaLocationLookup> stored = await _repository.SilaLocationLookup
                .FindByCondition(x => x.BuyerId == buyer.Id && x.Kind == lookupKind)
                .OrderBy(x => x.Name)
                .ToListAsync(cancellationToken);
            List<SilaLocationLookupDto> result = stored.Select(x => new SilaLocationLookupDto
            {
                Id = x.Id, Code = x.Code, Name = x.Name, Description = x.Description, IsActive = x.IsActive
            }).ToList();

            HashSet<string> known = new HashSet<string>(
                result.SelectMany(x => new[] { x.Name.ToLowerInvariant(), x.Code.ToLowerInvariant() }));
            bool isCategory = lookupKind == SilaLocationLookup.KIND_CATEGORY;

            IEnumerable<string> suggestions = SilaLocationTypeCatalog.Defaults
                .Select(x => isCategory ? x.DefaultCategory : x.DefaultBusinessUnit);
            List<string?> used = isCategory
                ? await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id).Select(x => x.LocationCategory).Distinct().ToListAsync(cancellationToken)
                : await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id).Select(x => x.BusinessUnit).Distinct().ToListAsync(cancellationToken);
            used.AddRange(isCategory
                ? await _repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyer.Id).Select(x => x.LocationCategory).Distinct().ToListAsync(cancellationToken)
                : await _repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyer.Id).Select(x => x.BusinessUnit).Distinct().ToListAsync(cancellationToken));

            foreach (string name in suggestions.Concat(used.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!.Trim())).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x))
            {
                string code = LookupCode(name);
                if (known.Contains(name.ToLowerInvariant()) || known.Contains(code.ToLowerInvariant()))
                {
                    continue;
                }

                known.Add(name.ToLowerInvariant());
                result.Add(new SilaLocationLookupDto { Id = null, Code = code, Name = name, IsActive = true, IsSuggested = true });
            }

            return result.OrderBy(x => x.Name).ToList();
        }

        public async Task<SilaLocationLookupDto> CreateLookupAsync(
            Guid organizationId, string kind, SilaLocationLookupWriteDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            string lookupKind = NormalizeKind(kind);
            string name = (request.Name ?? string.Empty).Trim();
            string code = (request.Code ?? string.Empty).Trim().ToUpperInvariant();
            if (name.Length == 0 || name.Length > 120)
            {
                throw new BadRequestCustomException("Name is not valid.", "Enter a name of at most 120 characters.");
            }

            if (code.Length == 0)
            {
                code = LookupCode(name);
            }

            if (code.Length == 0 || code.Length > 40)
            {
                throw new BadRequestCustomException("Code is not valid.", "Enter a code of at most 40 characters.");
            }

            if ((request.Description?.Length ?? 0) > 300)
            {
                throw new BadRequestCustomException("Description is too long.", "Shorten the description to 300 characters.");
            }

            SilaLocationLookup? duplicate = (await _repository.SilaLocationLookup
                .FindByCondition(x => x.BuyerId == buyer.Id && x.Kind == lookupKind)
                .ToListAsync(cancellationToken))
                .FirstOrDefault(x => x.Code == code || string.Equals(x.Name, name, StringComparison.OrdinalIgnoreCase));
            if (duplicate != null)
            {
                _logger.LogError($"Duplicate lookup refused. Kind: {lookupKind}, Code: {code}");
                throw new ConflictCustomException("Already exists.", $"{duplicate.Name} ({duplicate.Code}) already exists. Select it from the list.");
            }

            SilaLocationLookup row = new()
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                Kind = lookupKind,
                Code = code,
                Name = name,
                Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
                IsActive = request.IsActive ?? true
            };
            _repository.SilaLocationLookup.Create(row);
            await _repository.SaveAsync();
            return new SilaLocationLookupDto { Id = row.Id, Code = row.Code, Name = row.Name, Description = row.Description, IsActive = row.IsActive };
        }

        private static string LookupCode(string name)
        {
            char[] chars = name.Trim().ToUpperInvariant().Select(x => char.IsLetterOrDigit(x) ? x : '_').ToArray();
            string code = string.Join("_", new string(chars).Split('_', StringSplitOptions.RemoveEmptyEntries));
            return code.Length > 40 ? code[..40] : code;
        }

        public async Task<List<SilaPlantDto>> GetPlantsAsync(
            Guid organizationId, Guid? companyCodeId, string? search, string? status, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            string term = (search ?? string.Empty).Trim().ToLowerInvariant();
            string state = (status ?? string.Empty).Trim().ToUpperInvariant();
            List<SilaPlant> plants = await _repository.SilaPlant
                .FindByCondition(x => x.BuyerId == buyer.Id && (companyCodeId == null || x.CompanyCodeId == companyCodeId))
                .ToListAsync(cancellationToken);
            plants = plants
                .Where(x => state.Length == 0 || state == "ALL" || x.Status == state)
                .Where(x => term.Length == 0 || x.PlantCode.ToLowerInvariant().Contains(term) || x.PlantName.ToLowerInvariant().Contains(term)
                    || (x.ExternalPlantCode ?? string.Empty).ToLowerInvariant().Contains(term))
                .ToList();
            return await SilaPlantRules.ToDtosAsync(_repository, buyer.Id, plants, cancellationToken);
        }

        private async Task<SilaPlantDto> ReadPlantAsync(Guid buyerId, SilaPlant plant, CancellationToken cancellationToken)
            => (await SilaPlantRules.ToDtosAsync(_repository, buyerId, new List<SilaPlant> { plant }, cancellationToken)).First();

        public async Task<SilaPlantDto> CreatePlantAsync(
            Guid organizationId, Guid userId, Guid companyCodeId, SilaPlantWriteDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            CompanyCodeMaster? company = await _repository.CompanyCodeMaster
                .FindFirstByConditionAsync(x => x.Id == companyCodeId && x.BuyerId == buyer.Id && x.IsActive);
            if (company == null)
            {
                throw new NotFoundCustomException("Company code not found.", "Select an existing company code.");
            }

            SilaPlantRules.Normalize(request, company);
            SilaPlant? existing = await _repository.SilaPlant.FindFirstByConditionAsync(x => x.BuyerId == buyer.Id && x.PlantCode == request.PlantCode);
            if (existing != null)
            {
                CompanyCodeMaster? owner = await _repository.CompanyCodeMaster.FindFirstByConditionAsync(x => x.Id == existing.CompanyCodeId);
                _logger.LogError($"Plant code already exists. PlantCode: {request.PlantCode}, BuyerId: {buyer.Id}");
                throw new ConflictCustomException("Plant code already exists.",
                    $"Plant {request.PlantCode} already exists under company code {owner?.Code}. A plant belongs to one company code.");
            }

            BuyerProperty? legacy = await _repository.BuyerProperty.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.IsActive && x.PlantCode == request.PlantCode && x.CompanyCode != company.Code);
            if (legacy != null)
            {
                throw new ConflictCustomException("Plant code already exists.",
                    $"Plant {request.PlantCode} is already used by property {legacy.PropertyName} under company code {legacy.CompanyCode}.");
            }

            SilaPlant plant = new() { Id = Guid.NewGuid(), BuyerId = buyer.Id, CompanyCodeId = company.Id, Status = SilaPlantRules.STATUS_ACTIVE };
            SilaPlantRules.Apply(plant, request);
            _repository.SilaPlant.Create(plant);
            AddEvent(buyer.Id, plant.Id, "CREATED", $"Plant {plant.PlantCode} created under company code {company.Code}.", userId);
            await _repository.SaveAsync();
            _logger.LogInfo($"Plant created. PlantId: {plant.Id}, PlantCode: {plant.PlantCode}, BuyerId: {buyer.Id}");
            return await ReadPlantAsync(buyer.Id, plant, cancellationToken);
        }

        public async Task<SilaPlantDto> UpdatePlantAsync(
            Guid organizationId, Guid userId, Guid plantId, SilaPlantWriteDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            SilaPlant plant = await FindPlantAsync(buyer.Id, plantId);
            CompanyCodeMaster company = await _repository.CompanyCodeMaster.FindFirstByConditionAsync(x => x.Id == plant.CompanyCodeId)
                ?? throw new NotFoundCustomException("Company code not found.", "The company code of the plant no longer exists.");
            SilaPlantRules.Normalize(request, company);

            if (!string.Equals(plant.PlantCode, request.PlantCode, StringComparison.Ordinal))
            {
                string? dependency = await SilaPlantRules.DependenciesAsync(_repository, buyer.Id, plant, cancellationToken);
                if (dependency != null)
                {
                    throw new ConflictCustomException("The plant code is in use.", $"{dependency} Its code cannot be changed.");
                }

                bool taken = await _repository.SilaPlant.FindByCondition(x => x.BuyerId == buyer.Id && x.PlantCode == request.PlantCode && x.Id != plant.Id).AnyAsync(cancellationToken);
                if (taken)
                {
                    throw new ConflictCustomException("Plant code already exists.", $"Plant {request.PlantCode} already exists.");
                }
            }

            List<string> changes = new();
            Track(changes, "name", plant.PlantName, request.PlantName);
            Track(changes, "country", plant.Country, request.Country);
            Track(changes, "time zone", plant.TimeZone, request.TimeZone);
            Track(changes, "currency", plant.Currency, request.Currency);
            Track(changes, "code", plant.PlantCode, request.PlantCode);
            Track(changes, "external plant code", plant.ExternalPlantCode, request.ExternalPlantCode);
            SilaPlantRules.Apply(plant, request);
            _repository.SilaPlant.Update(plant);
            AddEvent(buyer.Id, plant.Id, "UPDATED", changes.Count == 0 ? "Plant saved." : "Changed " + string.Join(", ", changes) + ".", userId);
            await _repository.SaveAsync();
            return await ReadPlantAsync(buyer.Id, plant, cancellationToken);
        }

        public async Task<SilaPlantDto> SetPlantStatusAsync(Guid organizationId, Guid userId, Guid plantId, bool active, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            SilaPlant plant = await FindPlantAsync(buyer.Id, plantId);
            if (!active)
            {
                string? dependency = await SilaPlantRules.DependenciesAsync(_repository, buyer.Id, plant, cancellationToken);
                if (dependency != null)
                {
                    _logger.LogError($"Plant deactivation refused. PlantId: {plant.Id}. {dependency}");
                    throw new ConflictCustomException("The plant is in use.", $"{dependency} Reassign or deactivate them first.");
                }
            }

            plant.Status = active ? SilaPlantRules.STATUS_ACTIVE : SilaPlantRules.STATUS_INACTIVE;
            _repository.SilaPlant.Update(plant);
            AddEvent(buyer.Id, plant.Id, active ? "ACTIVATED" : "DEACTIVATED", $"Plant {plant.PlantCode} {(active ? "activated" : "deactivated")}.", userId);
            await _repository.SaveAsync();
            return await ReadPlantAsync(buyer.Id, plant, cancellationToken);
        }

        public async Task ActivateLocationAsync(Guid organizationId, Guid locationId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            InventoryLocation? location = await _repository.InventoryLocation
                .FindFirstByConditionAsync(x => x.Id == locationId && x.BuyerId == buyer.Id);
            if (location == null)
            {
                throw new NotFoundCustomException("Location not found.", "Select an inventory location of this organization.");
            }

            if (location.IsActive) return;

            BuyerProperty? property = await _repository.BuyerProperty
                .FindFirstByConditionAsync(x => x.Id == location.PropertyId && x.BuyerId == buyer.Id);
            if (property == null)
            {
                throw new ConflictCustomException("The property is missing.", "Assign the location to an existing property before activating it.");
            }

            if (property.PlantId.HasValue)
            {
                SilaPlant? plant = await _repository.SilaPlant.FindFirstByConditionAsync(x => x.Id == property.PlantId.Value && x.BuyerId == buyer.Id);
                if (plant != null && plant.Status != SilaPlantRules.STATUS_ACTIVE)
                {
                    throw new ConflictCustomException("The plant is inactive.", $"Activate plant {plant.PlantCode} before activating its locations.");
                }
            }

            if (location.ParentLocationId.HasValue)
            {
                bool parentActive = await _repository.InventoryLocation
                    .FindByCondition(x => x.Id == location.ParentLocationId.Value && x.BuyerId == buyer.Id && x.IsActive)
                    .AnyAsync(cancellationToken);
                if (!parentActive)
                {
                    throw new ConflictCustomException("The parent location is inactive.", "Activate the parent location first.");
                }
            }

            location.IsActive = true;
            _repository.InventoryLocation.Update(location);
            await _repository.SaveAsync();
        }

        public async Task<List<string>> GetPlantHistoryAsync(Guid organizationId, Guid plantId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            await FindPlantAsync(buyer.Id, plantId);
            List<InventoryWorkflowEvent> events = await _repository.InventoryWorkflowEvent
                .FindByCondition(x => x.BuyerId == buyer.Id && x.ReferenceType == REF_PLANT && x.ReferenceId == plantId)
                .OrderByDescending(x => x.DateCreated)
                .Take(50)
                .ToListAsync(cancellationToken);
            return events.Select(x => $"{x.DateCreated:yyyy-MM-dd HH:mm} {x.Action} {x.Comment}".Trim()).ToList();
        }

        public async Task<List<string>> GetStorageLocationsAsync(Guid organizationId, Guid plantId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            SilaPlant plant = await FindPlantAsync(buyer.Id, plantId);
            List<Guid> propertyIds = await _repository.BuyerProperty
                .FindByCondition(x => x.BuyerId == buyer.Id && (x.PlantId == plant.Id || x.PlantCode == plant.PlantCode))
                .Select(x => x.Id).ToListAsync(cancellationToken);
            List<string?> fromLocations = await _repository.InventoryLocation
                .FindByCondition(x => x.BuyerId == buyer.Id && propertyIds.Contains(x.PropertyId) && x.StorageLocationCode != null)
                .Select(x => x.StorageLocationCode).Distinct().ToListAsync(cancellationToken);
            List<string?> fromOutlets = await _repository.BuyerOutlet
                .FindByCondition(x => x.BuyerId == buyer.Id && x.PropertyId != null && propertyIds.Contains(x.PropertyId.Value) && x.StorageLocation != null)
                .Select(x => x.StorageLocation).Distinct().ToListAsync(cancellationToken);
            List<string?> fromCostCenters = await _repository.GoodsIssueCostCenter
                .FindByCondition(x => x.BuyerId == buyer.Id && x.PlantCode == plant.PlantCode && x.StorageLocationCode != string.Empty)
                .Select(x => (string?)x.StorageLocationCode).Distinct().ToListAsync(cancellationToken);
            string plantPrefix = $"{plant.PlantCode}:";
            List<string?> added = (await _repository.SilaLocationLookup
                .FindByCondition(x => x.BuyerId == buyer.Id && x.Kind == SilaLocationLookup.KIND_STORAGE_LOCATION && x.IsActive && x.Code.StartsWith(plantPrefix))
                .Select(x => x.Code).ToListAsync(cancellationToken))
                .Select(x => (string?)x.Substring(plantPrefix.Length)).ToList();
            return fromLocations.Concat(fromOutlets).Concat(fromCostCenters).Concat(added)
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Select(x => x!.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(x => x)
                .ToList();
        }

        public async Task<string> CreateStorageLocationAsync(
            Guid organizationId, Guid plantId, SilaPlantStorageLocationWriteDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            SilaPlant plant = await FindPlantAsync(buyer.Id, plantId);
            string storage = SilaLocationRules.NormalizeStorageCode(request.Code);
            string name = string.IsNullOrWhiteSpace(request.Name) ? storage : request.Name.Trim();
            if (name.Length > 120)
            {
                throw new BadRequestCustomException("Name is too long.", "Use at most 120 characters for the storage location name.");
            }

            List<string> existing = await GetStorageLocationsAsync(organizationId, plantId, cancellationToken);
            if (existing.Any(x => string.Equals(x, storage, StringComparison.OrdinalIgnoreCase)))
            {
                return storage;
            }

            _repository.SilaLocationLookup.Create(new SilaLocationLookup
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                Kind = SilaLocationLookup.KIND_STORAGE_LOCATION,
                Code = $"{plant.PlantCode}:{storage}",
                Name = name,
                IsActive = true
            });
            await _repository.SaveAsync();
            _logger.LogInfo($"Storage location added. PlantId: {plantId}, Code: {storage}");
            return storage;
        }

        private async Task<SilaPlant> FindPlantAsync(Guid buyerId, Guid plantId)
        {
            SilaPlant? plant = await _repository.SilaPlant.FindFirstByConditionAsync(x => x.Id == plantId && x.BuyerId == buyerId);
            return plant ?? throw new NotFoundCustomException("Plant not found.", "Select an existing plant.");
        }

        private void AddEvent(Guid buyerId, Guid plantId, string action, string comment, Guid userId)
        {
            _repository.InventoryWorkflowEvent.Create(new InventoryWorkflowEvent
            {
                Id = Guid.NewGuid(),
                BuyerId = buyerId,
                ReferenceType = REF_PLANT,
                ReferenceId = plantId,
                Action = action,
                Comment = comment.Length > 490 ? comment[..490] : comment,
                ActorUserId = userId,
                IsActive = true
            });
        }

        private static void Track(List<string> changes, string field, string? before, string? after)
        {
            if (!string.Equals(before ?? string.Empty, after ?? string.Empty, StringComparison.Ordinal))
            {
                changes.Add($"{field} '{before}' to '{after}'");
            }
        }

        public async Task<SilaOrganizationDefaultsDto> GetDefaultsAsync(
            Guid organizationId, SilaOrganizationDefaultsRequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            List<SilaLocationTypeTemplateDto> templates = await GetLocationTypesAsync(organizationId, cancellationToken);
            string typeCode = (request.LocationTypeCode ?? string.Empty).Trim().ToUpperInvariant();
            SilaLocationTypeTemplateDto? template = templates.FirstOrDefault(x => x.Code == typeCode);
            SilaOrganizationDefaultsDto result = new() { Template = template, ParentType = template?.ParentType ?? string.Empty };
            if (template == null && typeCode.Length > 0)
            {
                result.Warnings.Add($"Location type {typeCode} is not a known template.");
            }

            BuyerProperty? property = null;
            SilaPlant? plant = null;
            CompanyCodeMaster? company = null;
            if (request.PropertyId != null)
            {
                property = await _repository.BuyerProperty.FindFirstByConditionAsync(x => x.Id == request.PropertyId && x.BuyerId == buyer.Id);
                if (property == null)
                {
                    result.Warnings.Add("The parent property was not found.");
                }
            }

            Guid? plantId = property?.PlantId ?? request.PlantId;
            if (plantId != null)
            {
                plant = await _repository.SilaPlant.FindFirstByConditionAsync(x => x.Id == plantId && x.BuyerId == buyer.Id);
            }

            if (plant == null && property != null)
            {
                plant = await _repository.SilaPlant.FindFirstByConditionAsync(x => x.BuyerId == buyer.Id && x.PlantCode == property.PlantCode);
            }

            Guid? companyId = plant?.CompanyCodeId ?? request.CompanyCodeId;
            if (companyId != null)
            {
                company = await _repository.CompanyCodeMaster.FindFirstByConditionAsync(x => x.Id == companyId && x.BuyerId == buyer.Id);
            }

            if (company == null && property != null)
            {
                company = await _repository.CompanyCodeMaster.FindFirstByConditionAsync(x => x.BuyerId == buyer.Id && x.Code == property.CompanyCode);
            }

            result.CompanyCodeId = company?.Id;
            result.CompanyCode = company?.Code ?? property?.CompanyCode;
            result.CompanyName = company?.Name;
            result.PlantId = plant?.Id;
            result.PlantCode = plant?.PlantCode ?? property?.PlantCode;
            result.PlantName = plant?.PlantName;
            result.PropertyId = property?.Id;
            result.PropertyName = property?.PropertyName;
            result.Country = property?.Country ?? plant?.Country ?? company?.Country;
            result.Currency = plant?.Currency ?? company?.Currency;

            bool isProperty = typeCode == SilaLocationTypeCatalog.PROPERTY;
            if (!isProperty && property != null && !string.IsNullOrWhiteSpace(property.TimeZone))
            {
                result.TimeZone = new SilaDefaultValueDto { Value = property.TimeZone, Origin = SilaOrganizationDefaults.ORIGIN_INHERITED, Source = $"Property {property.PropertyName}" };
            }
            else
            {
                string? zone = !string.IsNullOrWhiteSpace(plant?.TimeZone) ? plant!.TimeZone : SilaOrganizationDefaults.TimeZoneForCountry(result.Country);
                if (zone != null)
                {
                    result.TimeZone = new SilaDefaultValueDto
                    {
                        Value = zone,
                        Origin = SilaOrganizationDefaults.ORIGIN_DEFAULT,
                        Source = !string.IsNullOrWhiteSpace(plant?.TimeZone) ? $"Plant {plant!.PlantCode}" : $"Country {result.Country}"
                    };
                }
                else
                {
                    result.TimeZoneRequired = true;
                    result.Warnings.Add("The time zone could not be determined from the country. Select a time zone.");
                }
            }

            if (template != null)
            {
                List<SilaLocationLookupDto> categories = await GetLookupsAsync(organizationId, "category", cancellationToken);
                List<SilaLocationLookupDto> units = await GetLookupsAsync(organizationId, "business-unit", cancellationToken);
                result.Category = new SilaDefaultValueDto { Value = template.DefaultCategory, Origin = SilaOrganizationDefaults.ORIGIN_DEFAULT, Source = $"Location type {template.Name}" };
                result.BusinessUnit = new SilaDefaultValueDto { Value = template.DefaultBusinessUnit, Origin = SilaOrganizationDefaults.ORIGIN_DEFAULT, Source = $"Location type {template.Name}" };
                result.CategoryExists = categories.Any(x => !x.IsSuggested && string.Equals(x.Name, template.DefaultCategory, StringComparison.OrdinalIgnoreCase));
                result.BusinessUnitExists = units.Any(x => !x.IsSuggested && string.Equals(x.Name, template.DefaultBusinessUnit, StringComparison.OrdinalIgnoreCase));
                if (!result.BusinessUnitExists)
                {
                    result.Warnings.Add($"Business unit {template.DefaultBusinessUnit} does not exist yet. Add it or choose another.");
                }
            }

            string locationName = (request.LocationName ?? string.Empty).Trim();
            string plantLabel = SilaOrganizationDefaults.PlantLabel(result.PlantCode, result.PlantName);
            string storageLabel = SilaOrganizationDefaults.StorageLabel(request.StorageLocationCode, request.StorageLocationName);
            result.Address = new SilaDefaultValueDto
            {
                Value = SilaOrganizationDefaults.GenerateAddress(locationName, isProperty ? null : result.PropertyName, plantLabel, storageLabel),
                Origin = SilaOrganizationDefaults.ORIGIN_DEFAULT,
                Source = "Generated from location, property, plant and storage location"
            };
            result.Description = new SilaDefaultValueDto
            {
                Value = SilaOrganizationDefaults.GenerateDescription(locationName, isProperty ? null : result.PropertyName, plantLabel),
                Origin = SilaOrganizationDefaults.ORIGIN_DEFAULT,
                Source = "Generated from location, property and plant"
            };

            if (request.ContactUserId != null)
            {
                result.ContactUser = (await SilaOrganizationUsers.LoadAsync(_identityApiClient, organizationId, cancellationToken))
                    .FirstOrDefault(x => x.UserId == request.ContactUserId);
            }

            return result;
        }

        public async Task<List<SilaUserLookupDto>> GetUsersAsync(Guid organizationId, string? search, List<Guid>? ids, int limit, CancellationToken cancellationToken)
        {
            List<SilaUserLookupDto> users = await SilaOrganizationUsers.LoadAsync(_identityApiClient, organizationId, cancellationToken);
            if (ids != null && ids.Count > 0)
            {
                return users.Where(x => ids.Contains(x.UserId)).ToList();
            }

            return SilaOrganizationUsers.Search(users, search, limit);
        }

        public async Task<SilaOrganizationImpactDto> GetImpactAsync(
            Guid organizationId, string subject, Guid? locationId, Guid? propertyId, Guid? plantId, string? newCode, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            string kind = (subject ?? string.Empty).Trim().ToUpperInvariant();
            SilaOrganizationImpactDto result = new() { Subject = kind };
            List<Guid> locationIds = new();
            switch (kind)
            {
                case "LOCATION_TYPE":
                {
                    InventoryLocation location = await _repository.InventoryLocation.FindFirstByConditionAsync(x => x.Id == locationId && x.BuyerId == buyer.Id)
                        ?? throw new NotFoundCustomException("Location not found.", "Select an existing location.");
                    locationIds.Add(location.Id);
                    int children = await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id && x.ParentLocationId == location.Id).CountAsync(cancellationToken);
                    Add(result, "Child locations", children, children > 0, "A location with child locations cannot change its type.");
                    break;
                }

                case "PROPERTY":
                {
                    BuyerProperty property = await _repository.BuyerProperty.FindFirstByConditionAsync(x => x.Id == propertyId && x.BuyerId == buyer.Id)
                        ?? throw new NotFoundCustomException("Property not found.", "Select an existing property.");
                    locationIds = await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id && x.PropertyId == property.Id).Select(x => x.Id).ToListAsync(cancellationToken);
                    Add(result, "Locations", locationIds.Count, locationIds.Count > 0, "Locations under the property inherit its company code, plant and time zone.");
                    int costCenters = await _repository.GoodsIssueCostCenter.FindByCondition(x => x.BuyerId == buyer.Id && x.PropertyId == property.Id).CountAsync(cancellationToken);
                    Add(result, "Goods Issue cost centers", costCenters, costCenters > 0, "Cost centers are mapped to the property and plant.");
                    int outlets = await _repository.BuyerOutlet.FindByCondition(x => x.BuyerId == buyer.Id && x.PropertyId == property.Id).CountAsync(cancellationToken);
                    Add(result, "Outlets", outlets, false, "Outlets of the property.");
                    break;
                }

                case "PLANT":
                {
                    SilaPlant plant = await FindPlantAsync(buyer.Id, plantId ?? Guid.Empty);
                    List<Guid> propertyIds = await _repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyer.Id && (x.PlantId == plant.Id || x.PlantCode == plant.PlantCode)).Select(x => x.Id).ToListAsync(cancellationToken);
                    Add(result, "Properties", propertyIds.Count, propertyIds.Count > 0, "Properties of the plant.");
                    locationIds = await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id && propertyIds.Contains(x.PropertyId)).Select(x => x.Id).ToListAsync(cancellationToken);
                    Add(result, "Locations", locationIds.Count, locationIds.Count > 0, "Locations under the properties of the plant.");
                    break;
                }

                default:
                    throw new BadRequestCustomException("Unknown subject.", "Use LOCATION_TYPE, PROPERTY or PLANT.");
            }

            if (locationIds.Count > 0)
            {
                int balances = await _repository.InventoryBalance.FindByCondition(x => x.BuyerId == buyer.Id && locationIds.Contains(x.LocationId) && (x.OnHandQty != 0 || x.InTransitQty != 0)).CountAsync(cancellationToken);
                Add(result, "Stock balances", balances, balances > 0, "Locations holding stock cannot change type, plant or company code.");
                int transactions = await _repository.InventoryTransaction.FindByCondition(x => x.BuyerId == buyer.Id && locationIds.Contains(x.LocationId)).CountAsync(cancellationToken);
                Add(result, "Inventory transactions", transactions, false, "Posted transactions keep their references.");
                int users = await _repository.InventoryLocationUserMapping.FindByCondition(x => locationIds.Contains(x.LocationId)).CountAsync(cancellationToken);
                Add(result, "Assigned users", users, false, "User to location mappings.");
            }

            result.Blocked = result.Items.Any(x => x.Blocking);
            result.Summary = result.Blocked
                ? "This change is blocked until the blocking items are cleared."
                : "No blocking items were found. Review the impacted items before changing.";
            return result;
        }

        private static void Add(SilaOrganizationImpactDto result, string area, int count, bool blocking, string detail)
        {
            result.Items.Add(new SilaOrganizationImpactItemDto { Area = area, Count = count, Blocking = blocking && count > 0, Detail = detail });
        }

        public async Task<SilaOrganizationRemediationDto> GetRemediationAsync(Guid organizationId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await GetBuyerAsync(organizationId);
            List<BuyerProperty> properties = await _repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive).ToListAsync(cancellationToken);
            List<InventoryLocation> locations = await _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive).ToListAsync(cancellationToken);
            List<CompanyCodeMaster> companies = await _repository.CompanyCodeMaster.FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive).ToListAsync(cancellationToken);
            List<SilaPlant> plants = await _repository.SilaPlant.FindByCondition(x => x.BuyerId == buyer.Id).ToListAsync(cancellationToken);
            List<SilaLocationTypeTemplateDto> templates = await GetLocationTypesAsync(organizationId, cancellationToken);
            HashSet<string> companyCodes = companies.Select(x => x.Code).ToHashSet();
            Dictionary<Guid, BuyerProperty> propertyById = properties.ToDictionary(x => x.Id);
            List<SilaOrganizationRemediationItemDto> items = new();

            void Item(string code, string severity, string entityType, Guid id, string reference, string message, string action)
                => items.Add(new SilaOrganizationRemediationItemDto { Code = code, Severity = severity, EntityType = entityType, EntityId = id, Reference = reference, Message = message, Action = action });

            foreach (BuyerProperty property in properties)
            {
                string reference = $"{property.PropertyName} ({property.CompanyCode}/{property.PlantCode})";
                if (string.IsNullOrWhiteSpace(property.CompanyCode) || !companyCodes.Contains(property.CompanyCode))
                {
                    Item("PROPERTY_NO_COMPANY_CODE", "ERROR", "PROPERTY", property.Id, reference, "The property has no valid company code.", "Assign an existing company code to the property.");
                }

                SilaPlant? plant = plants.FirstOrDefault(x => x.Id == property.PlantId);
                if (string.IsNullOrWhiteSpace(property.PlantCode) || plant == null)
                {
                    Item("PROPERTY_NO_PLANT", "ERROR", "PROPERTY", property.Id, reference, "The property is not linked to a plant of its company code.", "Create the plant under the company code and link the property.");
                }
                else if (plant.Status != SilaPlantRules.STATUS_ACTIVE)
                {
                    Item("PROPERTY_PLANT_INACTIVE", "ERROR", "PROPERTY", property.Id, reference, $"Plant {plant.PlantCode} is inactive.", "Activate the plant or move the property to an active plant.");
                }

                if (string.IsNullOrWhiteSpace(property.TimeZone))
                {
                    Item("PROPERTY_NO_TIMEZONE", "WARNING", "PROPERTY", property.Id, reference, "The property has no time zone.", "Set the property time zone; its locations inherit it.");
                }
            }

            foreach (IGrouping<string, InventoryLocation> group in locations.GroupBy(x => x.LocationCode.Trim().ToUpperInvariant()).Where(x => x.Count() > 1))
            {
                foreach (InventoryLocation duplicate in group)
                {
                    Item("DUPLICATE_LOCATION_CODE", "ERROR", "LOCATION", duplicate.Id, $"{duplicate.LocationCode} {duplicate.LocationName}", "The location code is used by more than one location.", "Rename one of the locations.");
                }
            }

            foreach (InventoryLocation location in locations)
            {
                string reference = $"{location.LocationCode} {location.LocationName}";
                propertyById.TryGetValue(location.PropertyId, out BuyerProperty? property);
                if (property == null)
                {
                    Item("LOCATION_NO_PROPERTY", "ERROR", "LOCATION", location.Id, reference, "The location has no active property.", "Assign the location to a property.");
                }
                else if (!plants.Any(x => x.Id == property.PlantId))
                {
                    Item("LOCATION_INVALID_PLANT", "WARNING", "LOCATION", location.Id, reference, $"The property {property.PropertyName} is not linked to a plant.", "Link the property to a plant.");
                }

                if (location.ParentLocationId != null)
                {
                    Item("NESTED_PARENT", "WARNING", "LOCATION", location.Id, reference, "The location has another location as its parent. The parent of a location is the property.", "Review the nesting. The existing parent is preserved.");
                }

                SilaLocationTypeTemplateDto? template = templates.FirstOrDefault(x => x.Code == location.LocationTypeCode);
                if (template != null && template.StorageLocation == SilaLocationTypeCatalog.STORAGE_REQUIRED && string.IsNullOrWhiteSpace(location.StorageLocationCode))
                {
                    Item("STORAGE_MISSING", "WARNING", "LOCATION", location.Id, reference, $"{template.Name} needs a storage location.", "Select a storage location of the plant.");
                }

                if (string.IsNullOrWhiteSpace(location.TimeZone) && string.IsNullOrWhiteSpace(property?.TimeZone))
                {
                    Item("LOCATION_NO_TIMEZONE", "WARNING", "LOCATION", location.Id, reference, "The location and its property have no time zone.", "Set the time zone on the property.");
                }

                if (!string.IsNullOrWhiteSpace(location.LocationManager) && location.ManagerUserId == null)
                {
                    Item("UNRESOLVED_MANAGER", "WARNING", "LOCATION", location.Id, reference, $"The manager '{location.LocationManager}' is free text and not linked to a user.", "Select the user of the User Master.");
                }

                if (!string.IsNullOrWhiteSpace(location.ContactPerson) && location.ContactUserId == null)
                {
                    Item("UNRESOLVED_CONTACT", "WARNING", "LOCATION", location.Id, reference, $"The contact person '{location.ContactPerson}' is free text and not linked to a user.", "Select the user of the User Master.");
                }
            }

            return new SilaOrganizationRemediationDto
            {
                GeneratedOn = DateTime.UtcNow,
                ErrorCount = items.Count(x => x.Severity == "ERROR"),
                WarningCount = items.Count(x => x.Severity == "WARNING"),
                Items = items.OrderBy(x => x.Severity).ThenBy(x => x.Code).ThenBy(x => x.Reference).Take(2000).ToList()
            };
        }

        public async Task<List<SilaLocationRecommendationDto>> GetRecommendationsAsync(Guid organizationId, string typeCode, CancellationToken cancellationToken)
        {
            List<SilaLocationTypeTemplateDto> templates = await GetLocationTypesAsync(organizationId, cancellationToken);
            string key = (typeCode ?? string.Empty).Trim().ToUpperInvariant();
            SilaLocationTypeTemplateDto? template = templates.FirstOrDefault(x => x.Code == key);
            List<SilaLocationRecommendationDto> result = new();
            if (template == null)
            {
                return result;
            }

            foreach (string capability in SilaLocationConfiguration.CapabilityKeys)
            {
                bool on = template.Capabilities.Contains(capability);
                result.Add(new SilaLocationRecommendationDto
                {
                    Key = $"CAP_{capability}",
                    Category = "Capability",
                    Kind = on ? "ENABLE" : "DISABLE",
                    Severity = "INFO",
                    CapabilityKey = capability,
                    Title = $"{(on ? "Enable" : "Keep off")} {capability.Replace('_', ' ').ToLowerInvariant()}",
                    Detail = $"{template.Name} {(on ? "normally uses" : "does not normally use")} this capability."
                });
            }

            foreach (string feature in template.Features)
            {
                result.Add(new SilaLocationRecommendationDto
                {
                    Key = $"FEATURE_{feature.ToUpperInvariant().Replace(' ', '_')}",
                    Category = "Operational feature",
                    Kind = "REVIEW",
                    Severity = "INFO",
                    Title = feature,
                    Detail = $"Recommended for a {template.Name}. Review it, then configure it in the location tabs."
                });
            }

            if (key == "KITCHEN" || key == "CENTRAL_KITCHEN")
            {
                result.Add(new SilaLocationRecommendationDto
                {
                    Key = "KITCHEN_GI_COST_CENTER", Category = "Validation", Kind = "VALIDATE", Severity = "WARNING",
                    Title = "Validate the Goods Issue cost center",
                    Detail = "A kitchen consumes ingredients; confirm the Goods Issue cost center of its plant or storage location."
                });
            }

            if (template.StorageLocation == SilaLocationTypeCatalog.STORAGE_REQUIRED)
            {
                result.Add(new SilaLocationRecommendationDto
                {
                    Key = "STORAGE_REQUIRED", Category = "Validation", Kind = "VALIDATE", Severity = "WARNING",
                    Title = "Select a storage location",
                    Detail = $"{template.Name} needs a storage location of its plant."
                });
            }

            return result;
        }
    }
}
