namespace Buyer.Domain.Dtos
{
    /// <summary>Approve or receive: the quantity per line. A line that is not sent keeps the quantity of the previous step.</summary>
    public class SilaTransferQuantitiesDto
    {
        public List<SilaTransferLineQuantityDto> Items { get; set; } = new();
        public string? Comment { get; set; }

        /// <summary>Receive: the name of the person who took the stock over at the destination.</summary>
        public string? ReceivingPersonName { get; set; }
    }
}
