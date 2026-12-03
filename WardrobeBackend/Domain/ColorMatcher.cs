using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public enum ColorFamily
{
    Unknown,
    Neutral,
    // Hues, in color-wheel order
    Red, Orange, Yellow, Green, Teal, Blue, Purple, Pink
}

/// <summary>
/// Reads an article's main color from its Palette (comma-separated color names written by the
/// classifier's color_name(), largest share first) and scores how well two colors go together. Deliberately simple and table-driven.
/// </summary>
public static class ColorMatcher
{
    /// <summary>Most a candidate can gain or lose from matching against the rest of the outfit.</summary>
    public const int MaxHarmony = 2;

    private static readonly ColorFamily[] Wheel =
    [
        ColorFamily.Red, ColorFamily.Orange, ColorFamily.Yellow, ColorFamily.Green,
        ColorFamily.Teal, ColorFamily.Blue, ColorFamily.Purple, ColorFamily.Pink
    ];

    private static readonly Dictionary<string, ColorFamily> Words = BuildWords();

    private static Dictionary<string, ColorFamily> BuildWords()
    {
        var map = new Dictionary<string, ColorFamily>(StringComparer.OrdinalIgnoreCase);

        void Add(ColorFamily family, params string[] words)
        {
            foreach (var word in words) map[word] = family;
        }

        // "dark blue" behaves like navy, so it is a neutral. It must be a two-word
        // entry so it wins over plain "blue".
        Add(ColorFamily.Neutral,
            "black", "white", "gray", "grey", "charcoal", "silver", "cream", "ivory",
            "beige", "tan", "khaki", "brown", "camel", "taupe", "navy", "dark blue", "off white");

        Add(ColorFamily.Red, "red", "maroon", "burgundy", "crimson", "wine");
        Add(ColorFamily.Orange, "orange", "rust", "tangerine", "coral");
        Add(ColorFamily.Yellow, "yellow", "gold", "mustard");
        Add(ColorFamily.Green, "green", "olive", "lime", "mint", "emerald", "sage", "forest");
        Add(ColorFamily.Teal, "teal", "turquoise", "cyan", "aqua");
        Add(ColorFamily.Blue, "blue");
        Add(ColorFamily.Purple, "purple", "violet", "lavender", "plum", "lilac");
        Add(ColorFamily.Pink, "pink", "magenta", "rose", "fuchsia", "blush");

        return map;
    }

    /// <summary>
    /// The article's dominant color: first recognizable palette entry, else a color word in its name.
    /// Blue jeans and blue denim jackets count as neutral, since denim goes with nearly everything.
    /// </summary>
    public static ColorFamily PrimaryColor(Article article)
    {
        var family = FirstColor(article);

        if (family == ColorFamily.Blue
            && ArticleTypeResolver.Resolve(article) is (ArticleType.Jeans or ArticleType.DenimJacket))
            return ColorFamily.Neutral;

        return family;
    }

    private static ColorFamily FirstColor(Article article)
    {
        var entries = (article.Palette ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        foreach (var entry in entries)
        {
            var family = Classify(entry);
            if (family != ColorFamily.Unknown) return family;
        }

        return Classify(article.Name);
    }

    /// <summary>Finds the first color word in the text, trying two-word names ("dark blue") before single words.</summary>
    public static ColorFamily Classify(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return ColorFamily.Unknown;

        var tokens = text.Split([' ', '-', '/', '_'], StringSplitOptions.RemoveEmptyEntries);

        for (int i = 0; i < tokens.Length; i++)
        {
            // The classifier writes "muted <hue>" for low-saturation (greyish, earthy) colors.
            // They pair easily with other colors, so treat them as neutral.
            if (tokens[i].Equals("muted", StringComparison.OrdinalIgnoreCase)
                && i + 1 < tokens.Length
                && Words.ContainsKey(tokens[i + 1]))
                return ColorFamily.Neutral;

            if (i + 1 < tokens.Length && Words.TryGetValue($"{tokens[i]} {tokens[i + 1]}", out var pair))
                return pair;

            if (Words.TryGetValue(tokens[i], out var single))
                return single;
        }

        return ColorFamily.Unknown;
    }

    /// <summary>-1 clash, 0 neutral-ish, +1 goes together.</summary>
    public static int Compatibility(ColorFamily a, ColorFamily b)
    {
        if (a == ColorFamily.Unknown || b == ColorFamily.Unknown) return 0;
        if (a == ColorFamily.Neutral || b == ColorFamily.Neutral) return 1;

        return HueDistance(a, b) switch
        {
            0 => 1,   // same hue
            1 => 1,   // neighbors
            2 => 0,
            3 => -1,  // clash
            _ => 0    // opposite
        };
    }

    /// <summary>How well the candidate goes with everything already chosen, capped at ±MaxHarmony.</summary>
    public static int HarmonyWith(Article candidate, IEnumerable<Article> chosen)
    {
        var color = PrimaryColor(candidate);
        int total = chosen.Sum(other => Compatibility(color, PrimaryColor(other)));

        return Math.Clamp(total, -MaxHarmony, MaxHarmony);
    }

    private static int HueDistance(ColorFamily a, ColorFamily b)
    {
        int diff = Math.Abs(Array.IndexOf(Wheel, a) - Array.IndexOf(Wheel, b));
        return Math.Min(diff, Wheel.Length - diff);
    }
}