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
    /// The Location Master 2.1 rules of a location write that need the database or the User Master: the manager and contact
    /// person are users of the organization, the location type is an active template, a template that requires a storage
    /// location gets one, and the type of a location holding stock is not changed.
    /// </summary>
    public static class SilaLocationOrganizationChecks
    {
        public static async Task RunAsync(
            IRepositoryWrapper repository, ILoggerManager logger, IIdentityApiClient identity, Guid organizationId, Guid buyerId,
            SilaLocationWriteDto request, InventoryLocation? existing, CancellationToken cancellationToken)
        {
            await SilaOrganizationUsers.EnsureEligibleAsync(
                identity, logger, organizationId, new Guid?[] { request.ManagerUserId, request.ContactUserId }, cancellationToken);

            string? typeCode = request.LocationTypeCode;
            if (string.IsNullOrEmpty(typeCode))
            {
                return;
            }

            List<SilaLocationLookup> overrides = await repository.SilaLocationLookup
                .FindByCondition(x => x.BuyerId == buyerId && x.Kind == SilaLocationLookup.KIND_LOCATION_TYPE)
                .ToListAsync(cancellationToken);
            SilaLocationTypeTemplateDto? template = SilaLocationTypeCatalog.Find(overrides, typeCode);
            if (template == null || (!template.IsActive && existing?.LocationTypeCode != typeCode))
            {
                logger.LogError($"Location type refused. LocationTypeCode: {typeCode}");
                throw new BadRequestCustomException("Invalid location type.", "Select an active location type.");
            }

            if (template.BaseType != request.LocationType && !string.IsNullOrEmpty(request.LocationType))
            {
                throw new BadRequestCustomException("Location type mismatch.", $"{template.Name} is a {template.BaseType} location.");
            }

            string storage = request.StorageLocationCode ?? existing?.StorageLocationCode ?? string.Empty;
            if (template.StorageLocation == SilaLocationTypeCatalog.STORAGE_REQUIRED && string.IsNullOrWhiteSpace(storage))
            {
                throw new BadRequestCustomException("Storage location required.", $"{template.Name} needs a storage location of its plant.");
            }

            if (existing != null && !string.IsNullOrEmpty(existing.LocationTypeCode) && existing.LocationTypeCode != typeCode)
            {
                int children = await repository.InventoryLocation
                    .FindByCondition(x => x.BuyerId == buyerId && x.ParentLocationId == existing.Id).CountAsync(cancellationToken);
                int balances = await repository.InventoryBalance
                    .FindByCondition(x => x.BuyerId == buyerId && x.LocationId == existing.Id && (x.OnHandQty != 0 || x.InTransitQty != 0))
                    .CountAsync(cancellationToken);
                if (children > 0 || balances > 0)
                {
                    logger.LogError($"Location type change refused. LocationId: {existing.Id}, Children: {children}, Balances: {balances}");
                    throw new ConflictCustomException("The location type cannot be changed.",
                        $"The location has {children} child location(s) and {balances} stock balance(s). Clear them before changing its type.");
                }
            }
        }

        /// <summary>A location without a time zone inherits the one of its property.</summary>
        public static void InheritTimeZone(InventoryLocation location, BuyerProperty? property)
        {
            if (string.IsNullOrWhiteSpace(location.TimeZone) && !string.IsNullOrWhiteSpace(property?.TimeZone))
            {
                location.TimeZone = property!.TimeZone;
            }
        }
    }
}
