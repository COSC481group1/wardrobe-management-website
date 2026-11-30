using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public static class ArticleMatcher
{
    private static readonly string[] WarmLayerKeywords =
    [
        "hoodie",
        "sweater",
        "cardigan",
        "jacket",
        "outerwear"
    ];

    public static bool IsWarmLayer(Article article)
    {
        string text = $"{article.Name} {article.Description} {string.Join(" ", article.Tags)}";

        return WarmLayerKeywords.Any(k => text.Contains(k, StringComparison.OrdinalIgnoreCase));
    }
}