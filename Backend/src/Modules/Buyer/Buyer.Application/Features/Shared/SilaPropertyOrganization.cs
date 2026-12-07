using System.Text.RegularExpressions;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// The Location Master 2.1 part of the property service: linking a property to a plant of its company code, the general
    /// information, and the control of company code / plant changes. Called by the existing create and update property use
    /// cases, so the Property Master screen and the Location Master share one service. A caller that sends none of the new
    /// fields keeps the old behaviour.
    /// </summary>
    public static class SilaPropertyOrganization
    {
        private static readonly Regex CountryPattern = new(@"^[A-Z]{2,3}$", RegexOptions.Compiled);

        public static async Task ApplyAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, BuyerProperty property, PropertyWriteDto request,
            bool isNew, CancellationToken cancellationToken)
        {
            string companyCode = request.CompanyCode.Trim();
            string plantCode = request.PlantCode.Trim();
            CompanyCodeMaster? company = await repository.CompanyCodeMaster
                .FindFirstByConditionAsync(x => x.BuyerId == buyerId && x.Code == companyCode && x.IsActive);

            SilaPlant? plant;
            if (request.PlantId != null && request.PlantId != Guid.Empty)
            {
                plant = await repository.SilaPlant.FindFirstByConditionAsync(x => x.Id == request.PlantId && x.BuyerId == buyerId && x.IsActive);
                if (plant == null || plant.Status != SilaPlantRules.STATUS_ACTIVE)
                {
                    logger.LogError($"Plant not found or inactive. PlantId: {request.PlantId}, BuyerId: {buyerId}");
                    throw new NotFoundCustomException("Plant not found.", "Select an active plant of the company code.");
                }

                if (company == null || plant.CompanyCodeId != company.Id)
                {
                    logger.LogError($"Plant belongs to another company code. PlantId: {plant.Id}, CompanyCode: {companyCode}");
                    throw new ConflictCustomException("Plant belongs to another company code.", $"Plant {plant.PlantCode} is not assigned to company code {companyCode}.");
                }

                if (!string.Equals(plant.PlantCode, plantCode, StringComparison.Ordinal))
                {
                    throw new BadRequestCustomException("Plant code does not match the plant.", $"The plant code must be {plant.PlantCode}.");
                }

                if (!isNew && (property.CompanyCode != companyCode || property.PlantCode != plantCode))
                {
                    int locations = await repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyerId && x.PropertyId == property.Id).CountAsync(cancellationToken);
                    if (locations > 0)
                    {
                        logger.LogError($"Property organization change refused. PropertyId: {property.Id}, Locations: {locations}");
                        throw new ConflictCustomException("The property has locations.",
                            $"The company code and plant of a property with {locations} location(s) cannot be changed here. Review the impact and reassign through a controlled migration.");
                    }
                }
            }
            else
            {
                // A property saved by the legacy contract is linked to the plant of its code when there is exactly that plant.
                plant = await repository.SilaPlant.FindFirstByConditionAsync(x => x.BuyerId == buyerId && x.PlantCode == plantCode && x.IsActive);
                if (plant != null && company != null && plant.CompanyCodeId != company.Id)
                {
                    logger.LogError($"Plant belongs to another company code. PlantCode: {plantCode}, CompanyCode: {companyCode}");
                    throw new ConflictCustomException("Plant belongs to another company code.", $"Plant {plantCode} is assigned to another company code.");
                }

                if (plant != null && company == null)
                {
                    plant = null;
                }
            }

            property.PlantId = plant?.Id;

            property.Country = Keep(property.Country, Clean(request.Country)?.ToUpperInvariant());
            property.TimeZone = Keep(property.TimeZone, Clean(request.TimeZone));
            property.Address = Keep(property.Address, Clean(request.Address));
            property.Description = Keep(property.Description, Clean(request.Description));
            property.LocationCategory = Keep(property.LocationCategory, Clean(request.LocationCategory));
            property.BusinessUnit = Keep(property.BusinessUnit, Clean(request.BusinessUnit));
            if (request.ManagerUserId != null)
            {
                property.ManagerUserId = request.ManagerUserId == Guid.Empty ? null : request.ManagerUserId;
                property.ManagerUserType = property.ManagerUserId == null ? null : (Clean(request.ManagerUserType)?.ToUpperInvariant() ?? SilaOrganizationUsers.USER_TYPE_CLOUD);
            }

            if (request.ContactUserId != null)
            {
                property.ContactUserId = request.ContactUserId == Guid.Empty ? null : request.ContactUserId;
                property.ContactUserType = property.ContactUserId == null ? null : (Clean(request.ContactUserType)?.ToUpperInvariant() ?? SilaOrganizationUsers.USER_TYPE_CLOUD);
            }

            if (request.FieldOrigins != null)
            {
                property.FieldOrigins = SilaOrganizationDefaults.WriteOrigins(request.FieldOrigins);
            }
        }

        /// <summary>Validates the new fields of a property write before anything is saved.</summary>
        public static void Validate(ILoggerManager logger, PropertyWriteDto request)
        {
            string? country = Clean(request.Country);
            if (!string.IsNullOrEmpty(country) && !CountryPattern.IsMatch(country.ToUpperInvariant()))
            {
                logger.LogError($"Property country is invalid. Country: {country}");
                throw new BadRequestCustomException("Country is not valid.", "Use a 2 or 3 letter ISO country code, for example AE.");
            }

            string? zone = Clean(request.TimeZone);
            if (!string.IsNullOrEmpty(zone) && !SilaLocationConfiguration.IsKnownTimeZone(zone))
            {
                throw new BadRequestCustomException("Unknown time zone.", "Use a time zone id such as Asia/Dubai.");
            }

            if ((request.Address?.Length ?? 0) > 300 || (request.Description?.Length ?? 0) > 300
                || (request.LocationCategory?.Length ?? 0) > 60 || (request.BusinessUnit?.Length ?? 0) > 60)
            {
                throw new BadRequestCustomException("A property field is too long.", "Shorten the address, description, category or business unit.");
            }
        }

        private static string? Clean(string? value) => value?.Trim();

        private static string? Keep(string? saved, string? requested)
        {
            if (requested == null)
            {
                return saved;
            }

            return requested.Length == 0 ? null : requested;
        }
    }
}
