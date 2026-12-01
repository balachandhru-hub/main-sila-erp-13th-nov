using System.Text.Json;

namespace Buyer.Domain.Dtos
{
    /// <summary>A table the screen already shows, sent back to be written as an Excel workbook.</summary>
    public class SilaTableExcelDto
    {
        public string? Title { get; set; }
        public string? Subtitle { get; set; }
        public string? SheetName { get; set; }
        public List<string> Columns { get; set; } = new();
        public List<List<JsonElement>> Rows { get; set; } = new();
    }

    public class SilaMaterialGroupDescriptionDto
    {
        public string Group { get; set; } = string.Empty;
        public string? Description { get; set; }
    }

    public class SilaMaterialGroupDescriptionsDto
    {
        public List<SilaMaterialGroupDescriptionDto> Items { get; set; } = new();
    }
}
