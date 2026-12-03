using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public static class ArticleMatcher
{
    // Only used when the article's type can't be resolved.
    private static readonly string[] WarmLayerKeywords =
    [
        "hoodie",
        "sweater",
        "cardigan",
        "jacket",
        "outerwear",
        "coat",
        "puffer"
    ];

    public static bool IsWarmLayer(Article article)
    {
        if (ArticleTypeResolver.Resolve(article) is { } type)
        {
            return ArticleTypeResolver.CategoryOf(type) == Category.Overtop
                   && ArticleTraits.WarmthOf(type) >= Warmth.Medium;
        }

        string text = $"{article.Name} {article.Description} {string.Join(" ", article.Tags)}";

        return WarmLayerKeywords.Any(k => text.Contains(k, StringComparison.OrdinalIgnoreCase));
    }
}
