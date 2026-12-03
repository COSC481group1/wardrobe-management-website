using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

/// <summary>
/// Ranks articles for a given weather using only the article's resolved type.
/// Higher is better. Only compare scores between articles competing for the same slot.
/// Articles whose type can't be resolved (e.g. shoes, headwear) score 0.
/// </summary>
public sealed class ArticleScorer
{
    private readonly WeatherAnalysis _weather;
    private readonly bool _wet;
    private readonly HashSet<ArticleType> _unsuited;

    private ArticleScorer(WeatherAnalysis weather)
    {
        _weather = weather;
        _unsuited = UnsuitedTypes(weather.Temperature);
        _wet = weather.Precipitation != PrecipitationCategory.None
               || weather.RainProbability >= RainProbabilityCategory.Likely;
    }

    public static ArticleScorer ForWeather(WeatherAnalysis weather) => new(weather);

    /// <param name="asMidLayer">A mid layer is worn under another layer, so rain and wind resistance don't count.</param>
    public int Score(Article article, bool asMidLayer = false)
    {
        if (ArticleTypeResolver.Resolve(article) is not { } type)
            return 0;

        var category = ArticleTypeResolver.CategoryOf(type);

        // How close is the article's warmth to what this weather needs? (+2 perfect ... -1 far off)
        int score = 2 - Math.Abs(
            (int)ArticleTraits.WarmthOf(type) - TargetWarmth(category, _weather.Temperature));

        if (category == Category.Overtop && !asMidLayer)
        {
            if (_wet)
                score += 2 * ArticleTraits.RainResistanceOf(type);

            if (_weather.Wind >= WindCategory.Windy)
                score += ArticleTraits.WindResistanceOf(type);
        }

        if (_unsuited.Contains(type))
            score -= 3;

        return score;
    }

    /// <summary>True if the article's type is clearly wrong for the temperature (e.g. shorts in the cold).</summary>
    public bool IsUnsuited(Article article) =>
        ArticleTypeResolver.Resolve(article) is { } type && _unsuited.Contains(type);

    private static int TargetWarmth(Category category, TemperatureCategory t) => category switch
    {
        Category.Overtop => t switch
        {
            TemperatureCategory.Freezing => 3,
            TemperatureCategory.Cold => 2,
            TemperatureCategory.Chilly or TemperatureCategory.Mild => 1,
            _ => 0
        },
        Category.Undertop => t switch
        {
            TemperatureCategory.Freezing or TemperatureCategory.Cold or TemperatureCategory.Chilly => 1,
            _ => 0
        },
        Category.Bottom => t switch
        {
            TemperatureCategory.Warm or TemperatureCategory.Hot => 0,
            _ => 2
        },
        _ => 0
    };

    private static HashSet<ArticleType> UnsuitedTypes(TemperatureCategory t) => t switch
    {
        TemperatureCategory.Freezing or TemperatureCategory.Cold =>
            [ArticleType.Shorts, ArticleType.Skirt, ArticleType.Dress],
        TemperatureCategory.Chilly =>
            [ArticleType.Shorts],
        TemperatureCategory.Warm or TemperatureCategory.Hot =>
            [ArticleType.Coat, ArticleType.Sweater, ArticleType.Hoodie],
        _ => []
    };
}