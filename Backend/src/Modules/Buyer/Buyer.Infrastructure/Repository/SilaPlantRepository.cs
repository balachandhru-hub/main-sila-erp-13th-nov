using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class SilaPlantRepository : RepositoryBase<SilaPlant>, ISilaPlantRepository
    {
        public SilaPlantRepository(RepositoryContext repositoryContext) : base(repositoryContext)
        {
        }
    }
}
