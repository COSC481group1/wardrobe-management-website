using Microsoft.AspNetCore.Mvc;
using WardrobeBackend.Domain;
using WardrobeBackend.Entities;

namespace WardrobeBackend.Controllers;

/// <summary>
/// Test harness for the outfit pipeline. Each endpoint exercises one stage:
/// analyze -> slots -> resolve-types -> candidates -> scores -> recommend,
/// plus run-scenarios, which runs the sample wardrobe through several weather presets.
/// Leave "wardrobe" empty in any POST body to use the sample wardrobe.
/// Remove or restrict to Development before shipping.
/// </summary>
[ApiController]
[Route("api/outfit-test")]
public class OutfitTestController : ControllerBase
{
    public class WeatherInput
    {
        /// <summary>"Feels like" temperature in Fahrenheit.</summary>
        public double FeelsLikeF { get; set; } = 50;

        /// <summary>WMO weather code (0 = clear, 61 = rain, 71 = snow, 95 = thunderstorm).</summary>
        public int Code { get; set; } = 0;

        /// <summary>Chance of rain, 0-100. Null is treated as unlikely.</summary>
        public double? RainChance { get; set; }

        /// <summary>Wind speed (mph).</summary>
        public double WindSpeed { get; set; } = 5;

        public WeatherAnalysis ToAnalysis() =>
            WeatherAnalyzer.AnalyzeWeather(FeelsLikeF, Code, RainChance, WindSpeed);
    }

    public class WardrobeRequest
    {
        public WeatherInput Weather { get; set; } = new();

        /// <summary>Leave empty to use the sample wardrobe.</summary>
        public List<Article> Wardrobe { get; set; } = [];

        /// <summary>Optional. Makes tie-breaking reproducible; omit for deterministic first-match.</summary>
        public int? Seed { get; set; }

        public List<Article> EffectiveWardrobe => Wardrobe.Count > 0 ? Wardrobe : Sample();
    }

    // Stage 1a: raw weather -> categories
    [HttpGet("analyze")]
    public ActionResult<WeatherAnalysis> Analyze([FromQuery] WeatherInput input) =>
        input.ToAnalysis();

    // Stage 1b: categories -> raw requirements vs merged slots
    [HttpGet("slots")]
    public IActionResult Slots([FromQuery] WeatherInput input)
    {
        var analysis = input.ToAnalysis();
        var raw = ClothingRequirementGenerator.GenerateRequirements(analysis);
        var slots = OutfitPlanner.BuildSlots(analysis);

        return Ok(new
        {
            analysis,
            rawRequirementCount = raw.Count,
            rawRequirements = raw,
            slotCount = slots.Count,
            slots
        });
    }

    // Stage 2a: what type did each article resolve to, and is it a warm layer?
    [HttpPost("resolve-types")]
    public IActionResult ResolveTypes([FromBody] WardrobeRequest request)
    {
        var result = request.EffectiveWardrobe.Select(a =>
        {
            var type = ArticleTypeResolver.Resolve(a);
            Warmth? warmth = type is null ? null : ArticleTraits.WarmthOf(type.Value);

            return new
            {
                a.ArticleId,
                a.Name,
                a.Category,
                type,
                warmth,
                isWarmLayer = ArticleMatcher.IsWarmLayer(a),
                color = ColorMatcher.PrimaryColor(a)
            };
        });

        return Ok(result);
    }

    // Stage 2b: which articles could fill each slot?
    [HttpPost("candidates")]
    public IActionResult Candidates([FromBody] WardrobeRequest request)
    {
        var analysis = request.Weather.ToAnalysis();
        var slots = OutfitPlanner.BuildSlots(analysis);
        var wardrobe = request.EffectiveWardrobe;

        var result = slots.Select(slot => new
        {
            slot,
            candidates = WardrobeFilter.FindCandidates(slot, wardrobe)
                .Select(a => new { a.ArticleId, a.Name, a.Category })
        });

        return Ok(new { analysis, slots = result });
    }

    // Stage 3: candidates ranked by score, best first
    [HttpPost("scores")]
    public IActionResult Scores([FromBody] WardrobeRequest request)
    {
        var analysis = request.Weather.ToAnalysis();
        var scorer = ArticleScorer.ForWeather(analysis);
        var slots = OutfitPlanner.BuildSlots(analysis);
        var wardrobe = request.EffectiveWardrobe;

        object Describe(Article a, bool asMidLayer) => new
        {
            a.ArticleId,
            a.Name,
            type = ArticleTypeResolver.Resolve(a),
            color = ColorMatcher.PrimaryColor(a),
            score = scorer.Score(a, asMidLayer),
            unsuited = scorer.IsUnsuited(a)
        };

        var result = slots.Select(slot => new
        {
            slot,
            ranked = WardrobeFilter.FindCandidates(slot, wardrobe)
                .OrderByDescending(a => scorer.Score(a, slot.Role == LayerRole.Mid))
                .Select(a => Describe(a, slot.Role == LayerRole.Mid))
        });

        var dresses = wardrobe
            .Where(a => ArticleTypeResolver.Resolve(a) == ArticleType.Dress)
            .OrderByDescending(a => scorer.Score(a))
            .Select(a => Describe(a, false));

        return Ok(new { analysis, slots = result, dresses });
    }

    // Stage 4: the full pipeline
    [HttpPost("recommend")]
    public ActionResult<OutfitRecommendation> Recommend([FromBody] WardrobeRequest request)
    {
        var analysis = request.Weather.ToAnalysis();
        Random? rng = request.Seed is int seed ? new Random(seed) : null;

        return OutfitRecommender.Recommend(analysis, request.EffectiveWardrobe, rng);
    }

    // One click: sample wardrobe across a range of weather presets, compact output.
    [HttpGet("run-scenarios")]
    public IActionResult RunScenarios()
    {
        var scenarios = new (string Name, double F, int Code, double? Rain, double Wind)[]
        {
            ("Freezing + snow",         20, 71, null, 12),
            ("Freezing + very windy",   15,  0, null, 35),
            ("Cold + rain",             38, 61,   90,  5),
            ("Chilly + windy",          50,  0,   10, 25),
            ("Mild, clear",             65,  0, null,  5),
            ("Warm, clear",             75,  0, null,  5),
            ("Hot, clear",              92,  0, null,  3),
            ("Hot + thunderstorm",      88, 95,   95, 15),
        };

        var wardrobe = Sample();

        var result = scenarios.Select(s =>
        {
            var analysis = WeatherAnalyzer.AnalyzeWeather(s.F, s.Code, s.Rain, s.Wind);
            var outfit = OutfitRecommender.Recommend(analysis, wardrobe);

            return new
            {
                scenario = s.Name,
                analysis,
                complete = outfit.IsComplete,
                items = outfit.Items.Select(i => new
                {
                    category = i.Slot.Category,
                    article = i.Article?.Name ?? "(none)",
                    notes = i.Notes
                })
            };
        });

        return Ok(result);
    }

    // Copy this into the "wardrobe" field of the POST endpoints, or just leave the field empty.
    [HttpGet("sample-wardrobe")]
    public List<Article> SampleWardrobe() => Sample();

    // Shaped like real classifier output: "<Color> <Type>", with the type, category key and colors as tags.
    private static List<Article> Sample() =>
    [
        new() { ArticleId = 1,  Category = Category.Overtop,  Name = "Brown Coat",              Description = "Brown Coat with gray and charcoal", Palette = "brown, gray, charcoal", Tags = ["coat", "overshirt", "brown", "gray", "charcoal"] },
        new() { ArticleId = 2,  Category = Category.Overtop,  Name = "Black Hoodie with white", Description = "Black Hoodie",                       Palette = "black, white",         Tags = ["hoodie", "overshirt", "black", "white"] },
        new() { ArticleId = 3,  Category = Category.Overtop,  Name = "Green Jacket",            Description = "Green Jacket",                       Palette = "green",                Tags = ["jacket", "overshirt", "green"] },
        new() { ArticleId = 4,  Category = Category.Overtop,  Name = "Blue Denim Jacket",       Description = "Blue Denim Jacket",                  Palette = "blue",                 Tags = ["denim jacket", "overshirt", "blue"] },
        new() { ArticleId = 5,  Category = Category.Overtop,  Name = "Gray Sweater",            Description = "Gray Sweater",                       Palette = "gray",                 Tags = ["sweater", "overshirt", "gray"] },
        new() { ArticleId = 6,  Category = Category.Overtop,  Name = "Dark Blue Blazer",        Description = "Dark blue Blazer with brown and gray", Palette = "dark blue, brown, gray", Tags = ["blazer", "overshirt", "dark blue", "brown", "gray"] },
        new() { ArticleId = 7,  Category = Category.Undertop, Name = "White T-shirt",           Description = "White T-shirt",                      Palette = "white",                Tags = ["t-shirt", "undershirt", "white"] },
        new() { ArticleId = 8,  Category = Category.Undertop, Name = "Blue Shirt",              Description = "Blue Shirt",                         Palette = "blue",                 Tags = ["shirt", "undershirt", "blue"] },
        new() { ArticleId = 9,  Category = Category.Undertop, Name = "Black Polo",              Description = "Black Polo",                         Palette = "black",                Tags = ["polo", "undershirt", "black"] },
        new() { ArticleId = 10, Category = Category.Bottom,   Name = "Blue Jeans",              Description = "Blue Jeans",                         Palette = "blue",                 Tags = ["jeans", "legs", "blue"] },
        new() { ArticleId = 11, Category = Category.Bottom,   Name = "Khaki Shorts",            Description = "Khaki Shorts",                       Palette = "khaki",                Tags = ["shorts", "legs", "khaki"] },
        new() { ArticleId = 12, Category = Category.Bottom,   Name = "Black Long Pants",        Description = "Black Long Pants",                   Palette = "black",                Tags = ["long pants", "legs", "black"] },
        new() { ArticleId = 13, Category = Category.Misc,     Name = "Yellow Dresses",          Description = "Yellow Dresses",                     Palette = "yellow",               Tags = ["dresses", "yellow"] },
        new() { ArticleId = 14, Category = Category.Shoe,     Name = "Brown Boots",             Description = "Brown Boots",                        Palette = "brown",                Tags = ["boots", "brown"] },
        new() { ArticleId = 15, Category = Category.Shoe,     Name = "White Sneakers",          Description = "White Sneakers",                     Palette = "white",                Tags = ["sneakers", "white"] }
    ];
}