using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class SilaLocationLookupRepository : RepositoryBase<SilaLocationLookup>, ISilaLocationLookupRepository
    {
        public SilaLocationLookupRepository(RepositoryContext repositoryContext) : base(repositoryContext)
        {
        }
    }
}
