namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>What the shop shows: one JSON document, edited under Admin > Shop Design.</summary>
    public interface IStorefront
    {
        /// <summary>The saved document, or null when nothing has been saved (or the table is not there yet).</summary>
        Task<string?> GetContentAsync();

        /// <summary>Saves the document. False when the table has not been created yet.</summary>
        Task<bool> SaveContentAsync(string json);
    }
}
