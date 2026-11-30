using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public record OutfitSlot(
    Category Category,
    bool RequiresWarmLayer,
    IReadOnlyList<string> Reasons
);

public record OutfitItem(
    OutfitSlot Slot,
    Article? Article,
    IReadOnlyList<string> Notes
);

public record Outfit(
    WeatherAnalysis Weather,
    IReadOnlyList<OutfitItem> Items
)
{
    public bool IsComplete => Items.All(i => i.Article is not null);
}

/// <summary>
/// Collapses overlapping weather requirements into distinct outfit slots.
/// A rain jacket that also blocks wind and keeps you warm is ONE slot, not three.
/// </summary>
public static class OutfitPlanner
{
    public static List<OutfitSlot> BuildSlots(WeatherAnalysis weather)
    {
        // Keep each source separate so we can take the max per category
        // (Freezing asks for 2 overtops; wind + rain should not add 2 more).
        var sources = new List<List<ClothingRequirement>>
        {
            ClothingRequirementGenerator.AnalyzeTemperature(weather.Temperature),
            ClothingRequirementGenerator.AnalyzeWind(weather.Wind),
            ClothingRequirementGenerator.AnalyzePrecipitation(weather.Precipitation),
            ClothingRequirementGenerator.AnalyzeRainProbability(weather.RainProbability)
        };

        var slots = new List<OutfitSlot>();

        foreach (var category in Enum.GetValues<Category>())
        {
            var perSource = sources
                .Select(s => s.Where(r => r.Category == category).ToList())
                .ToList();

            int count = perSource.Max(l => l.Count);
            if (count == 0) continue;

            var primary = perSource.First(l => l.Count == count);

            // Reasons from other sources (wind, rain, ...) attach to the first slot.
            var extraReasons = perSource
                .Where(l => !ReferenceEquals(l, primary))
                .SelectMany(l => l)
                .Select(r => r.Reason);

            for (int i = 0; i < count; i++)
            {
                var reasons = new List<string> { primary[i].Reason };
                if (i == 0) reasons.AddRange(extraReasons);

                slots.Add(new OutfitSlot(
                    category,
                    primary[i].RequiresWarmLayer,
                    reasons.Distinct().ToList()
                ));
            }
        }

        return slots;
    }
}