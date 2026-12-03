using WardrobeBackend.Domain;
using WardrobeBackend.Entities;

namespace WardrobeBackend.Models;

public record RecommendedItemDto(
    Category Category,
    IReadOnlyList<string> Reasons,
    ArticleDto? Article,
    IReadOnlyList<string> Notes
);

public record OutfitRecommendationDto(
    WeatherAnalysis Weather,
    bool Complete,
    IReadOnlyList<RecommendedItemDto> Items
);

public static class OutfitRecommendationMappings
{
    public static OutfitRecommendationDto ToDto(this OutfitRecommendation recommendation) =>
        new(
            recommendation.Weather,
            recommendation.IsComplete,
            recommendation.Items
                .Select(i => new RecommendedItemDto(
                    i.Slot.Category,
                    i.Slot.Reasons,
                    i.Article?.ToDto(),
                    i.Notes))
                .ToList()
        );
}