using Buyer.Domain.Common;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>The documents whose approval level can be reassigned: their approval type and the number shown to approvers.</summary>
    public static class SilaApprovalDocuments
    {
        public static string ApprovalTypeOf(string referenceType)
        {
            return referenceType switch
            {
                Common.SILA_REF_MATERIAL_PRICE => Common.SILA_APPROVAL_TYPE_MATERIAL_PRICE,
                Common.SILA_REF_RECIPE => Common.SILA_APPROVAL_TYPE_RECIPE,
                _ => throw new BadRequestCustomException("This approval cannot be reassigned.", "Reassign is available for price changes and recipes.")
            };
        }

        public static async Task<string> NumberOfAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, string referenceType, Guid referenceId)
        {
            ApprovalTypeOf(referenceType);
            if (referenceType == Common.SILA_REF_MATERIAL_PRICE)
            {
                MaterialPriceChange? change = await repository.MaterialPriceChange.FindFirstByConditionAsync(
                    x => x.Id == referenceId && x.BuyerId == buyerId && x.IsActive);
                if (change == null)
                {
                    logger.LogError($"Price change not found. ReferenceId: {referenceId}");
                    throw new NotFoundCustomException("Price change not found.", "Select a price change of this organization.");
                }

                return change.RequestNumber;
            }

            Recipe? recipe = await repository.Recipe.FindFirstByConditionAsync(x => x.Id == referenceId && x.BuyerId == buyerId && x.IsActive);
            if (recipe == null)
            {
                logger.LogError($"Recipe not found. ReferenceId: {referenceId}");
                throw new NotFoundCustomException("Recipe not found.", "Select a recipe of this organization.");
            }

            return recipe.RecipeCode;
        }
    }
}
