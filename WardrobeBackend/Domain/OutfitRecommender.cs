using WardrobeBackend.Entities;

namespace WardrobeBackend.Domain;

public static class OutfitRecommender
{
    /// <summary>
    /// Builds an outfit from the user's wardrobe for the given weather.
    /// Pass a Random for variety among equally-scored items; omit for deterministic output.
    /// </summary>
    public static OutfitRecommendation Recommend(
        WeatherAnalysis weather,
        IEnumerable<Article> wardrobe,
        Random? rng = null)
    {
        var slots = OutfitPlanner.BuildSlots(weather);
        var scorer = ArticleScorer.ForWeather(weather);
        var available = wardrobe.ToList();
        var results = new OutfitItem?[slots.Count];

        // A dress can cover both the Undertop and Bottom slots.
        TryFillWithDress(slots, results, available, scorer, rng);

        // Warm-layer slots go first so a non-warm slot can't take the only warm jacket.
        // After that the most visible pieces are chosen first, so later picks can match their colors.
        var order = Enumerable.Range(0, slots.Count)
            .Where(i => results[i] is null)
            .OrderByDescending(i => slots[i].RequiresWarmLayer)
            .ThenBy(i => FillPriority(slots[i].Category))
            .ThenBy(i => i)
            .ToList();

        foreach (int i in order)
        {
            var slot = slots[i];
            var candidates = WardrobeFilter.FindCandidates(slot, available);
            var notes = new List<string>();
            Article? pick = null;

            if (candidates.Count == 0)
            {
                if (slot.Role == LayerRole.Mid)
                    notes.Add("No mid layer (hoodie or sweater) found.");
                else if (slot.RequiresWarmLayer)
                    notes.Add("No warm layer found in this category.");
                else
                    notes.Add($"No {slot.Category} items in wardrobe.");
            }
            else
            {
                var chosen = results
                    .Where(r => r?.Article is not null)
                    .Select(r => r!.Article!)
                    .Distinct()
                    .ToList();

                pick = PickBest(candidates, scorer, chosen, rng, slot.Role == LayerRole.Mid);
                available.Remove(pick); // don't reuse an article in another slot

                if (scorer.IsUnsuited(pick))
                    notes.Add("May not suit this weather.");
            }

            results[i] = new OutfitItem(slot, pick, notes);
        }

        return new OutfitRecommendation(weather, results.Select(r => r!).ToList());
    }

    private static int FillPriority(Category category) => category switch
    {
        Category.Overtop => 0,
        Category.Bottom => 1,
        Category.Undertop => 2,
        Category.Shoe => 3,
        Category.Headwear => 4,
        _ => 5
    };

    private static void TryFillWithDress(
        List<OutfitSlot> slots,
        OutfitItem?[] results,
        List<Article> available,
        ArticleScorer scorer,
        Random? rng)
    {
        int top = slots.FindIndex(s => s.Category == Category.Undertop);
        int bottom = slots.FindIndex(s => s.Category == Category.Bottom);
        if (top < 0 || bottom < 0) return;
        if (slots[top].RequiresWarmLayer || slots[bottom].RequiresWarmLayer) return;

        var dresses = available
            .Where(a => ArticleTypeResolver.Resolve(a) == ArticleType.Dress)
            .ToList();
        if (dresses.Count == 0) return;

        var dress = PickBest(dresses, scorer, [], rng);

        var tops = WardrobeFilter.FindCandidates(slots[top], available);
        var bottoms = WardrobeFilter.FindCandidates(slots[bottom], available);

        // The dress counts for both slots, so compare it against the best top + best bottom.
        if (tops.Count > 0 && bottoms.Count > 0)
        {
            int separates = tops.Max(a => scorer.Score(a)) + bottoms.Max(a => scorer.Score(a));
            if (scorer.Score(dress) * 2 <= separates) return;
        }

        available.Remove(dress);

        var topNotes = new List<string>();
        if (scorer.IsUnsuited(dress)) topNotes.Add("May not suit this weather.");

        results[top] = new OutfitItem(slots[top], dress, topNotes);
        results[bottom] = new OutfitItem(slots[bottom], dress, ["Covered by the dress."]);
    }

    /// <summary>Best by weather score plus how well the color goes with what's already chosen.</summary>
    private static Article PickBest(
        List<Article> candidates,
        ArticleScorer scorer,
        IReadOnlyList<Article> chosen,
        Random? rng,
        bool asMidLayer = false)
    {
        var scored = candidates
            .Select(a => (Article: a, Score: scorer.Score(a, asMidLayer) + ColorMatcher.HarmonyWith(a, chosen)))
            .ToList();

        int best = scored.Max(s => s.Score);
        var top = scored.Where(s => s.Score == best).Select(s => s.Article).ToList();

        return rng is null ? top[0] : top[rng.Next(top.Count)];
    }
}