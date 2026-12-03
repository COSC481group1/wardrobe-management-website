using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

/// <summary>
/// Where an Overtop slot sits when layering. Mid = worn under another layer (hoodie, sweater);
/// Outer = the layer that faces the weather. None = not an overtop slot.
/// </summary>
public enum LayerRole { None, Mid, Outer }

public record OutfitSlot(
    Category Category,
    bool RequiresWarmLayer,
    IReadOnlyList<string> Reasons,
    LayerRole Role = LayerRole.None
);

public record OutfitItem(
    OutfitSlot Slot,
    Article? Article,
    IReadOnlyList<string> Notes
);

public record OutfitRecommendation(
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

            // Reasons from other sources (wind, rain, ...) attach to the last slot of the
            // category, which for layered overtops is the outer layer that faces the weather.
            var extraReasons = perSource
                .Where(l => !ReferenceEquals(l, primary))
                .SelectMany(l => l)
                .Select(r => r.Reason)
                .ToList();

            for (int i = 0; i < count; i++)
            {
                bool isOvertop = category == Category.Overtop;
                bool isMid = isOvertop && count > 1 && i == 0;

                var role = !isOvertop ? LayerRole.None : isMid ? LayerRole.Mid : LayerRole.Outer;

                var reasons = new List<string>
                {
                    isMid ? "Warm mid layer to wear under the outer layer" : primary[i].Reason
                };
                if (i == count - 1) reasons.AddRange(extraReasons);

                slots.Add(new OutfitSlot(
                    category,
                    primary[i].RequiresWarmLayer,
                    reasons.Distinct().ToList(),
                    role
                ));
            }
        }

        return slots;
    }
}