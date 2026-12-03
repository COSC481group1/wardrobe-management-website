namespace WardrobeBackend.Domain;

public enum Warmth { None = 0, Light = 1, Medium = 2, Heavy = 3 }

/// <summary>
/// Fixed properties of each article type. The classifier only tells us the type
/// and colors, so everything the scorer knows about an article comes from here.
/// </summary>
public static class ArticleTraits
{
    public static Warmth WarmthOf(ArticleType type) => type switch
    {
        ArticleType.Coat => Warmth.Heavy,

        ArticleType.Hoodie or ArticleType.Sweater or ArticleType.Jacket
            or ArticleType.Jeans or ArticleType.LongPants => Warmth.Medium,

        ArticleType.DenimJacket or ArticleType.SportsJacket or ArticleType.Blazer
            or ArticleType.Polo or ArticleType.Shirt => Warmth.Light,

        _ => Warmth.None // TShirt, Shorts, Skirt, Dress
    };

    /// <summary>0-3: how well the type keeps rain and snow off.</summary>
    public static int RainResistanceOf(ArticleType type) => type switch
    {
        ArticleType.Coat or ArticleType.Jacket => 2,
        ArticleType.SportsJacket => 1,
        _ => 0
    };

    /// <summary>0-3: how well the type blocks wind.</summary>
    public static int WindResistanceOf(ArticleType type) => type switch
    {
        ArticleType.Coat => 3,
        ArticleType.Jacket or ArticleType.SportsJacket => 2,
        ArticleType.DenimJacket or ArticleType.Hoodie or ArticleType.Blazer => 1,
        _ => 0
    };
}