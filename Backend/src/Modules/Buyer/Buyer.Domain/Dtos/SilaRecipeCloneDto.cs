namespace Buyer.Domain.Dtos
{
    /// <summary>
    /// Clone or copy an existing recipe into a new DRAFT with a fresh recipe code.
    /// Mode CLONE keeps outlet prices; Mode COPY clears outlet prices for a blank pricing slate.
    /// Both clear POS bindings so the new recipe does not collide with the source's selling item.
    /// </summary>
    public class SilaRecipeCloneDto
    {
        /// <summary>CLONE | COPY. Defaults to CLONE when empty.</summary>
        public string? Mode { get; set; }

        /// <summary>Optional override name. When empty, "{Name} (Clone)" or "{Name} (Copy)" is used.</summary>
        public string? Name { get; set; }

        /// <summary>Source version to duplicate. Latest when null.</summary>
        public int? Version { get; set; }
    }
}
