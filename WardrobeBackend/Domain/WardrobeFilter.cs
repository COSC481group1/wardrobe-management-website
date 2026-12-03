using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public static class WardrobeFilter
{
    /// <summary>
    /// Returns the articles that could fill the slot: same category, a warm layer if the slot
    /// requires one, and only hoodies or sweaters for a mid-layer slot. Does no ranking.
    /// </summary>
    public static List<Article> FindCandidates(OutfitSlot slot, IEnumerable<Article> wardrobe)
    {
        var candidates = wardrobe.Where(a => a.Category == slot.Category);

        if (slot.RequiresWarmLayer)
            candidates = candidates.Where(ArticleMatcher.IsWarmLayer);

        if (slot.Role == LayerRole.Mid)
            candidates = candidates.Where(a =>
                ArticleTypeResolver.Resolve(a) is (ArticleType.Hoodie or ArticleType.Sweater));

        return candidates.ToList();
    }
}