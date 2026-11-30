using Microsoft.AspNetCore.Mvc;
using WardrobeBackend.Domain;
using WardrobeBackend.Entities;

namespace WardrobeBackend.Controllers;

/// <summary>
/// Test harness for the outfit pipeline. Each endpoint exercises one stage:
/// analyze -> slots -> candidates -> recommend.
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
        public List<Article> Wardrobe { get; set; } = [];

        /// <summary>Optional. Makes tie-breaking reproducible; omit for deterministic first-match.</summary>
        public int? Seed { get; set; }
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

    // Stage 2: which articles could fill each slot?
    [HttpPost("candidates")]
    public IActionResult Candidates([FromBody] WardrobeRequest request)
    {
        var analysis = request.Weather.ToAnalysis();
        var slots = OutfitPlanner.BuildSlots(analysis);

        var result = slots.Select(slot => new
        {
            slot,
            candidates = WardrobeFilter.FindCandidates(slot, request.Wardrobe)
                .Select(a => new { a.ArticleId, a.Name, a.Category })
        });

        return Ok(new { analysis, slots = result });
    }

    // Paste this into the "wardrobe" field of the POST endpoints.
    [HttpGet("sample-wardrobe")]
    public List<Article> SampleWardrobe() =>
    [
        new() { ArticleId = 1,  Category = Category.Overtop,  Name = "Gore-Tex rain shell", Tags = ["waterproof", "jacket", "shell"] },
        new() { ArticleId = 2,  Category = Category.Overtop,  Name = "Puffer jacket",       Tags = ["insulated", "down", "jacket"] },
        new() { ArticleId = 3,  Category = Category.Overtop,  Name = "Fleece hoodie",       Tags = ["fleece", "hoodie"] },
        new() { ArticleId = 4,  Category = Category.Overtop,  Name = "Denim jacket",        Tags = ["jacket"] },
        new() { ArticleId = 5,  Category = Category.Undertop, Name = "Cotton t-shirt",      Tags = ["cotton"] },
        new() { ArticleId = 6,  Category = Category.Undertop, Name = "Thermal long sleeve", Tags = ["thermal"] },
        new() { ArticleId = 7,  Category = Category.Undertop, Name = "Linen shirt",         Tags = ["linen", "breathable"] },
        new() { ArticleId = 8,  Category = Category.Bottom,   Name = "Jeans",               Tags = [] },
        new() { ArticleId = 9,  Category = Category.Bottom,   Name = "Lightweight shorts",  Tags = ["lightweight"] },
        new() { ArticleId = 10, Category = Category.Shoe,     Name = "Waterproof boots",    Tags = ["waterproof", "boots", "insulated"] },
        new() { ArticleId = 11, Category = Category.Shoe,     Name = "Mesh sneakers",       Tags = ["breathable", "mesh"] },
        new() { ArticleId = 12, Category = Category.Headwear, Name = "Wool beanie",         Tags = ["wool"] }
    ];
}