using Buyer.Application.Contracts;
using Buyer.Domain.Dto;
using Buyer.Domain.Dtos;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// The User Master of the tenant as the Location Master sees it: a lookup by user id, name or email, and the check that a
    /// referenced user belongs to the signed-in organization. Only the fields the identity service already supplies are returned.
    /// </summary>
    public static class SilaOrganizationUsers
    {
        public const string USER_TYPE_CLOUD = "CLOUD";

        public static async Task<List<SilaUserLookupDto>> LoadAsync(IIdentityApiClient identity, Guid organizationId, CancellationToken cancellationToken)
        {
            List<IdentityUserDto> users = await identity.GetOrganizationUsers(organizationId, cancellationToken, true);
            return (users ?? new List<IdentityUserDto>())
                .GroupBy(x => x.UserId)
                .Select(x => ToLookup(x.First()))
                .OrderBy(x => x.Name)
                .ToList();
        }

        public static SilaUserLookupDto ToLookup(IdentityUserDto user)
        {
            return new SilaUserLookupDto
            {
                UserId = user.UserId,
                UserName = user.UserName ?? string.Empty,
                Name = user.Name ?? string.Empty,
                Email = user.Email ?? string.Empty,
                RoleName = user.RoleName,
                UserType = USER_TYPE_CLOUD,
                IsActive = true
            };
        }

        public static List<SilaUserLookupDto> Search(List<SilaUserLookupDto> users, string? search, int limit)
        {
            string term = (search ?? string.Empty).Trim();
            IEnumerable<SilaUserLookupDto> found = term.Length == 0
                ? users
                : users.Where(x => Contains(x.UserName, term) || Contains(x.Name, term) || Contains(x.Email, term) || x.UserId.ToString().StartsWith(term, StringComparison.OrdinalIgnoreCase));
            return found.Take(limit <= 0 ? 25 : Math.Min(limit, 100)).ToList();
        }

        /// <summary>Refuses a user id that is not a user of the organization. An empty or missing id is skipped.</summary>
        public static async Task EnsureEligibleAsync(
            IIdentityApiClient identity, ILoggerManager logger, Guid organizationId, IEnumerable<Guid?> userIds, CancellationToken cancellationToken)
        {
            List<Guid> ids = userIds.Where(x => x != null && x != Guid.Empty).Select(x => x!.Value).Distinct().ToList();
            if (ids.Count == 0)
            {
                return;
            }

            List<SilaUserLookupDto> users = await LoadAsync(identity, organizationId, cancellationToken);
            Guid? unknown = ids.Cast<Guid?>().FirstOrDefault(id => users.All(user => user.UserId != id));
            if (unknown != null)
            {
                logger.LogError($"Location responsibility refused: the user is not a user of the organization. UserId: {unknown}, OrganizationId: {organizationId}");
                throw new BadRequestCustomException("User not found.", "Select a user of this organization as the location manager or contact person.");
            }
        }

        private static bool Contains(string? text, string term) => text != null && text.Contains(term, StringComparison.OrdinalIgnoreCase);
    }
}
