using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class LocationIngredientSwapSettingsRepository : RepositoryBase<LocationIngredientSwapSettings>, ILocationIngredientSwapSettingsRepository
    {
        public LocationIngredientSwapSettingsRepository(RepositoryContext context) : base(context)
        {
        }
    }
}
