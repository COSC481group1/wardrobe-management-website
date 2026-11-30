using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public static class WardrobeFilter
{
    /// <summary>
    /// Returns the articles that could fill the slot: same category, and a warm
    /// layer if the slot requires one. Does no ranking.
    /// </summary>
    public static List<Article> FindCandidates(OutfitSlot slot, IEnumerable<Article> wardrobe)
    {
        var inCategory = wardrobe.Where(a => a.Category == slot.Category);

        return slot.RequiresWarmLayer
            ? inCategory.Where(ArticleMatcher.IsWarmLayer).ToList()
            : inCategory.ToList();
    }
}