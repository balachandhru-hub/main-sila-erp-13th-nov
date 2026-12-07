using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.SilaInventoryEvidence
{
    /// <summary>The documents a proof photo can belong to.</summary>
    public static class SilaInventoryEvidenceRules
    {
        public const string FOLDER = "sila/evidence";
        public const int MAX_PER_DOCUMENT = 10;

        public static readonly string[] ReferenceTypes =
        {
            Common.SILA_REF_ADJUSTMENT, Common.SILA_REF_STOCK_COUNT, Common.SILA_REF_GOODS_ISSUE, Common.SILA_REF_ITO
        };

        public static string Reference(ILoggerManager logger, string? referenceType)
        {
            string value = (referenceType ?? string.Empty).Trim().ToUpperInvariant();
            if (!ReferenceTypes.Contains(value))
            {
                logger.LogError($"Evidence reference type is not supported. ReferenceType: {referenceType}");
                throw new BadRequestCustomException("Document type not supported.", "Attach the photo to an adjustment, stock count, goods issue or transfer.");
            }

            return value;
        }

        public static SilaInventoryEvidenceDto Map(InventoryEvidence evidence) => new SilaInventoryEvidenceDto
        {
            Id = evidence.Id,
            ReferenceType = evidence.ReferenceType,
            ReferenceId = evidence.ReferenceId,
            FileName = evidence.FileName,
            Note = evidence.Note,
            DateCreated = evidence.DateCreated,
            CreatedBy = evidence.CreatedBy
        };
    }

    public class AddSilaInventoryEvidenceCommand : IRequest<SilaInventoryEvidenceDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public SilaInventoryEvidenceUploadDto Request { get; set; } = new();
    }

    public class AddSilaInventoryEvidenceCommandHandler : IRequestHandler<AddSilaInventoryEvidenceCommand, SilaInventoryEvidenceDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IConfiguration _configuration;

        public AddSilaInventoryEvidenceCommandHandler(IRepositoryWrapper repository, ILoggerManager logger, IConfiguration configuration)
        {
            _repository = repository;
            _logger = logger;
            _configuration = configuration;
        }

        public async Task<SilaInventoryEvidenceDto> Handle(AddSilaInventoryEvidenceCommand request, CancellationToken cancellationToken)
        {
            SilaInventoryEvidenceUploadDto file = request.Request;
            string referenceType = SilaInventoryEvidenceRules.Reference(_logger, file.ReferenceType);
            _logger.LogInfo($"Adding evidence photo. ReferenceType: {referenceType}, ReferenceId: {file.ReferenceId}, Bytes: {file.Content.Length}, UserId: {request.UserId}");

            if (file.ReferenceId == Guid.Empty)
            {
                throw new BadRequestCustomException("Document not found.", "Attach the photo to a saved document.");
            }

            if (file.Content.Length == 0)
            {
                throw new BadRequestCustomException("Photo is empty.", "Take or select a photo as proof.");
            }

            if (file.Content.Length > SilaPhotoRules.MAX_PHOTO_BYTES)
            {
                throw new BadRequestCustomException("Photo is too large.", "Upload a photo of at most 8 MB.");
            }

            string? extension = SilaPhotoRules.DetectExtension(file.Content);
            if (extension == null)
            {
                throw new BadRequestCustomException("File type not accepted.", "Upload the photo as a JPEG or PNG image.");
            }

            string basePath = _configuration[Common.BASE_FOLDER_PATH] ?? string.Empty;
            if (string.IsNullOrWhiteSpace(basePath))
            {
                _logger.LogError("FolderPath:BasePath is not configured.");
                throw new FailedDependencyCustomException("File storage is not configured.", "Ask your administrator to configure the file storage folder.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            int existing = await _repository.InventoryEvidence
                .FindByCondition(x => x.BuyerId == buyer.Id && x.ReferenceType == referenceType && x.ReferenceId == file.ReferenceId && x.IsActive)
                .CountAsync(cancellationToken);
            if (existing >= SilaInventoryEvidenceRules.MAX_PER_DOCUMENT)
            {
                throw new BadRequestCustomException("Too many photos.", $"A document can have at most {SilaInventoryEvidenceRules.MAX_PER_DOCUMENT} proof photos.");
            }

            Guid id = Guid.NewGuid();
            string storedName = $"{id}{extension}";
            string relativePath = Path.Combine(SilaInventoryEvidenceRules.FOLDER, referenceType.ToLowerInvariant(), file.ReferenceId.ToString(), storedName);
            string directory = Path.Combine(basePath, SilaInventoryEvidenceRules.FOLDER, referenceType.ToLowerInvariant(), file.ReferenceId.ToString());
            Directory.CreateDirectory(directory);
            await File.WriteAllBytesAsync(Path.Combine(directory, storedName), file.Content, cancellationToken);

            string displayName = Path.GetFileNameWithoutExtension(Path.GetFileName(file.FileName ?? string.Empty)).Trim();
            if (string.IsNullOrWhiteSpace(displayName) || displayName.Length > 100)
            {
                displayName = $"proof-{DateTime.UtcNow:yyyyMMddHHmmss}";
            }

            string? note = file.Note?.ReplaceLineEndings(" ").Trim();
            SilaInputRules.MaxLength(_logger, note, SilaInputRules.COMMENT_LENGTH, "note");
            InventoryEvidence evidence = new InventoryEvidence
            {
                Id = id,
                BuyerId = buyer.Id,
                ReferenceType = referenceType,
                ReferenceId = file.ReferenceId,
                FilePath = relativePath,
                FileName = displayName + extension,
                Note = string.IsNullOrEmpty(note) ? null : note,
                IsActive = true
            };
            _repository.InventoryEvidence.Create(evidence);
            InventoryLedger ledger = new InventoryLedger(_repository, buyer.Id, request.UserId);
            ledger.AddEvent(referenceType, file.ReferenceId, "EVIDENCE_ADDED", evidence.FileName);
            await _repository.SaveAsync();
            _logger.LogInfo($"Evidence photo added. EvidenceId: {evidence.Id}");
            return SilaInventoryEvidenceRules.Map(evidence);
        }
    }

    public class GetSilaInventoryEvidenceQuery : IRequest<List<SilaInventoryEvidenceDto>>
    {
        public Guid OrganizationId { get; set; }
        public string ReferenceType { get; set; } = string.Empty;
        public Guid ReferenceId { get; set; }
    }

    public class GetSilaInventoryEvidenceQueryHandler : IRequestHandler<GetSilaInventoryEvidenceQuery, List<SilaInventoryEvidenceDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaInventoryEvidenceQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<List<SilaInventoryEvidenceDto>> Handle(GetSilaInventoryEvidenceQuery request, CancellationToken cancellationToken)
        {
            string referenceType = SilaInventoryEvidenceRules.Reference(_logger, request.ReferenceType);
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            List<InventoryEvidence> rows = await _repository.InventoryEvidence
                .FindByCondition(x => x.BuyerId == buyer.Id && x.ReferenceType == referenceType && x.ReferenceId == request.ReferenceId && x.IsActive)
                .OrderBy(x => x.DateCreated)
                .ToListAsync(cancellationToken);
            return rows.Select(SilaInventoryEvidenceRules.Map).ToList();
        }
    }

    public class GetSilaInventoryEvidenceFileQuery : IRequest<SilaStockCountPhotoFileDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid EvidenceId { get; set; }
    }

    public class GetSilaInventoryEvidenceFileQueryHandler : IRequestHandler<GetSilaInventoryEvidenceFileQuery, SilaStockCountPhotoFileDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IConfiguration _configuration;

        public GetSilaInventoryEvidenceFileQueryHandler(IRepositoryWrapper repository, ILoggerManager logger, IConfiguration configuration)
        {
            _repository = repository;
            _logger = logger;
            _configuration = configuration;
        }

        public async Task<SilaStockCountPhotoFileDto> Handle(GetSilaInventoryEvidenceFileQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            InventoryEvidence? evidence = await _repository.InventoryEvidence
                .FindByCondition(x => x.Id == request.EvidenceId && x.BuyerId == buyer.Id && x.IsActive)
                .FirstOrDefaultAsync(cancellationToken);
            if (evidence == null)
            {
                throw new NotFoundCustomException("Photo not found.", "Open a proof photo of this document.");
            }

            string basePath = _configuration[Common.BASE_FOLDER_PATH] ?? string.Empty;
            string? fullPath = string.IsNullOrWhiteSpace(basePath) ? null : SilaPhotoRules.ResolvePath(basePath, evidence.FilePath);
            if (fullPath == null || !File.Exists(fullPath))
            {
                throw new NotFoundCustomException("Photo file not found.", "The stored photo is no longer available. Take the photo again.");
            }

            return new SilaStockCountPhotoFileDto
            {
                FileName = evidence.FileName,
                ContentType = SilaPhotoRules.ContentTypeOf(evidence.FilePath),
                Content = await File.ReadAllBytesAsync(fullPath, cancellationToken)
            };
        }
    }
}
