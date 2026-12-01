using System.Text.Json;
using System.Text.RegularExpressions;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Entities;
using PreferenceEntity = Buyer.Domain.Entities.SilaUserPreference;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.SilaUserPreference
{
    public static class SilaUserPreferenceRules
    {
        public const int MAX_PAYLOAD_CHARS = 120_000;
        private static readonly Regex ScopePattern = new Regex("^[a-z0-9][a-z0-9-]{0,59}$", RegexOptions.Compiled);

        public static string Scope(string? scope)
        {
            string value = scope?.Trim().ToLowerInvariant() ?? string.Empty;
            if (!ScopePattern.IsMatch(value))
            {
                throw new BadRequestCustomException("Unknown preference scope.", "Use lowercase letters, digits and dashes, at most 60 characters.");
            }

            return value;
        }
    }

    /// <summary>The preference document of the signed-in user for a screen; "{}" when nothing was saved.</summary>
    public class GetSilaUserPreferenceQuery : IRequest<string>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public string Scope { get; set; } = string.Empty;
    }

    public class GetSilaUserPreferenceQueryHandler : IRequestHandler<GetSilaUserPreferenceQuery, string>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaUserPreferenceQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<string> Handle(GetSilaUserPreferenceQuery request, CancellationToken cancellationToken)
        {
            string scope = SilaUserPreferenceRules.Scope(request.Scope);
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string? payload = await _repository.SilaUserPreference
                .FindByCondition(x => x.BuyerId == buyer.Id && x.UserId == request.UserId && x.Scope == scope && x.IsActive)
                .Select(x => x.Payload)
                .FirstOrDefaultAsync(cancellationToken);
            return payload ?? "{}";
        }
    }

    /// <summary>Saves the preference document of the signed-in user for a screen.</summary>
    public class SaveSilaUserPreferenceCommand : IRequest<string>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public string Scope { get; set; } = string.Empty;
        public string Payload { get; set; } = "{}";
    }

    public class SaveSilaUserPreferenceCommandHandler : IRequestHandler<SaveSilaUserPreferenceCommand, string>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public SaveSilaUserPreferenceCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<string> Handle(SaveSilaUserPreferenceCommand request, CancellationToken cancellationToken)
        {
            string scope = SilaUserPreferenceRules.Scope(request.Scope);
            string payload = request.Payload?.Trim() ?? string.Empty;
            if (payload.Length == 0 || payload.Length > SilaUserPreferenceRules.MAX_PAYLOAD_CHARS)
            {
                throw new BadRequestCustomException("Preferences are empty or too large.", $"Send a JSON object of at most {SilaUserPreferenceRules.MAX_PAYLOAD_CHARS} characters.");
            }

            try
            {
                using JsonDocument document = JsonDocument.Parse(payload);
                if (document.RootElement.ValueKind != JsonValueKind.Object)
                {
                    throw new BadRequestCustomException("Preferences must be a JSON object.", "Send the preferences as a JSON object.");
                }
            }
            catch (JsonException)
            {
                throw new BadRequestCustomException("Preferences are not valid JSON.", "Send the preferences as a JSON object.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            PreferenceEntity? row = await _repository.SilaUserPreference
                .FindByCondition(x => x.BuyerId == buyer.Id && x.UserId == request.UserId && x.Scope == scope)
                .FirstOrDefaultAsync(cancellationToken);
            if (row == null)
            {
                _repository.SilaUserPreference.Create(new PreferenceEntity
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyer.Id,
                    UserId = request.UserId,
                    Scope = scope,
                    Payload = payload,
                    IsActive = true
                });
            }
            else
            {
                row.Payload = payload;
                row.IsActive = true;
                _repository.SilaUserPreference.Update(row);
            }

            await _repository.SaveAsync();
            _logger.LogInfo($"User preferences saved. Scope: {scope}, BuyerId: {buyer.Id}");
            return payload;
        }
    }
}
