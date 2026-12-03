using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public enum ArticleType
{
    // Undertop
    Polo, Shirt, TShirt,
    // Overtop
    Blazer, Coat, DenimJacket, Hoodie, Jacket, SportsJacket, Sweater,
    // Bottom
    Jeans, LongPants, Shorts, Skirt,
    // Misc
    Dress
}

public static class ArticleTypeResolver
{
    // Each type has a category and common names/aliases.
    private static readonly (ArticleType Type, Category Category, string[] Aliases)[] Labels =
    [
        // Undertop
        (ArticleType.Polo, Category.Undertop,
            ["polo", "polo shirt"]),

        (ArticleType.Shirt, Category.Undertop,
            ["shirt", "button up", "button down", "dress shirt", "quarter zip"]),

        (ArticleType.TShirt, Category.Undertop,
            ["tshirt", "t shirt", "tee shirt", "tee", "undershirt",
             "tank top", "tank", "long sleeve tee", "long sleeve t shirt"]),

        // Overtop
        (ArticleType.Blazer, Category.Overtop,
            ["blazer", "sport coat"]),

        (ArticleType.Coat, Category.Overtop,
            ["coat", "parka", "raincoat", "trench coat", "winter coat",
             "puffer", "puffer coat", "overcoat"]),

        (ArticleType.DenimJacket, Category.Overtop,
            ["denim jacket", "jean jacket"]),

        (ArticleType.Hoodie, Category.Overtop,
            ["hoodie", "hooded sweatshirt", "sweatshirt", "pullover hoodie"]),

        (ArticleType.SportsJacket, Category.Overtop,
            ["sports jacket", "track jacket", "windbreaker", "wind resistant jacket"]),

        (ArticleType.Jacket, Category.Overtop,
            ["jacket", "bomber jacket", "leather jacket",
             "shirt jacket", "overshirt jacket", "overshirt", "vest"]),

        (ArticleType.Sweater, Category.Overtop,
            ["sweater", "jumper", "cardigan", "crewneck", "knitwear",
             "knit sweater", "pullover", "turtleneck", "fleece"]),

        // Bottom
        (ArticleType.Jeans, Category.Bottom,
            ["jeans", "denim pants", "denim trousers"]),

        (ArticleType.LongPants, Category.Bottom,
            ["long pants", "pants", "trousers", "chinos", "slacks",
             "dress pants", "leggings", "joggers", "sweatpants"]),

        (ArticleType.Shorts, Category.Bottom,
            ["shorts", "bermuda shorts", "short pants"]),

        (ArticleType.Skirt, Category.Bottom,
            ["skirt", "mini skirt", "midi skirt", "maxi skirt"]),

        // Misc
        (ArticleType.Dress, Category.Misc,
            ["dress", "sundress", "gown"])
    ];

    public static Category CategoryOf(ArticleType type) =>
        Labels.First(l => l.Type == type).Category;

    /// <summary>
    /// Resolves an article type from Name, Description, Tags, then Filename.
    /// Supports classifier-generated text and common user vocabulary.
    /// Only types belonging to the article's category are considered.
    /// </summary>
    public static ArticleType? Resolve(Article article)
    {
        string?[] sources =
        [
            article.Name,
            article.Description,
            string.Join(" ", article.Tags),
            article.Filename
        ];

        foreach (var source in sources)
        {
            var match = Match(source, article.Category);
            if (match is not null)
                return match;
        }

        return null;
    }

    private static ArticleType? Match(string? source, Category category)
    {
        string text = Normalize(source);
        if (text.Length == 0)
            return null;

        // Check longer aliases before shorter ones.
        // This prevents generic matches from winning over specific clothing types.
        foreach (var entry in Labels
                     .Where(l => l.Category == category)
                     .SelectMany(l => l.Aliases.Select(alias =>
                         (l.Type, Alias: Normalize(alias))))
                     .OrderByDescending(a => a.Alias.Length))
        {
            if (entry.Alias.Length == 0)
                continue;

            if (text.Contains(entry.Alias, StringComparison.Ordinal))
                return entry.Type;
        }

        return null;
    }

    private static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return "";

        // Normalize punctuation, spaces, hyphens, etc.
        // Example: "T-Shirt" -> "tshirt", "Button-Down" -> "buttondown"
        string text = new string(
            value.Where(char.IsLetterOrDigit).ToArray()
        ).ToLowerInvariant();

        // Retain the classifier's existing noise removal.
        foreach (var noise in new[] { "overshirt", "undershirt", "legs" })
            text = text.Replace(noise, "");

        return text;
    }
}