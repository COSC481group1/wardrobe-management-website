namespace WardrobeBackend.Controllers;
using Microsoft.OpenApi;
using Microsoft.AspNetCore.Mvc;
using WardrobeBackend.Entities;
using WardrobeBackend.Models;
using WardrobeBackend.Services;
using Microsoft.AspNetCore.Authorization;
using WardrobeBackend.Domain;

[ApiController]
[Authorize]
[Route("[controller]")]
public class WardrobeController : ControllerBase
{
    private string CurrentUserEmail =>
        User.Claims.First(c => c.Type == "Email").Value;

    private readonly ILogger<WardrobeController> _logger;
    private readonly IArticleService _articles;
    private readonly IOutfitService _outfits;    

    public WardrobeController(ILogger<WardrobeController> logger, IArticleService articles, IOutfitService outfits)
    {
        _logger = logger;
        _articles = articles;
        _outfits = outfits;
    }

    [HttpPost("article")]
    public async Task<IActionResult> AddArticle(ArticleDto articleDto, CancellationToken ct)
    {
        var saved = await _articles.SaveAsync(CurrentUserEmail, articleDto.ToEntity(), ct);
        return saved is null ? NotFound() : Ok(saved.ToDto());
    }

    [HttpGet("articles")]
    public async Task<ArticleDto[]> GetArticles(CancellationToken ct) =>
        [.. (await _articles.GetAllAsync(CurrentUserEmail, ct)).Select(a => a.ToDto())];

    [HttpPost("outfit")]
    public async Task<IActionResult> AddOutfit(OutfitDto outfitDto, CancellationToken ct)
    {
        var saved = await _outfits.SaveAsync(CurrentUserEmail, outfitDto.ToEntity(), ct);
        return saved is null ? NotFound() : Ok(saved.ToDto());
    }

    [HttpGet("outfits")]
    public async Task<OutfitDto[]> GetOutfits(CancellationToken ct) =>
        [.. (await _outfits.GetAllAsync(CurrentUserEmail, ct)).Select(o => o.ToDto())];

    [HttpPost("recommendation")]
    public async Task<IActionResult> GetRecommendation(
        WeatherDto weather,
        [FromQuery] int? seed,
        CancellationToken ct)
    {
        if (weather.TemperatureF is < -100 or > 150 || weather.FeelsLikeF is < -100 or > 150 ||
            weather.WindSpeed is < 0 or > 200 ||
            weather.RainChance is < 0 or > 100)
            return BadRequest("Invalid weather values.");

        var analysis = WeatherAnalyzer.AnalyzeWeather(
            weather.FeelsLikeF,
            weather.Code,
            weather.RainChance,
            weather.WindSpeed
        );

        var articles = (await _articles.GetAllAsync(CurrentUserEmail, ct)).ToList();
        Random rng = seed is int s ? new Random(s) : Random.Shared;

        var recommendation = OutfitRecommender.Recommend(analysis, articles, rng);

        return Ok(recommendation.ToDto());
    }

    [HttpPost("weather")]
    public async Task<IActionResult> ReceiveWeather(WeatherDto weather, CancellationToken ct)
    {
        if (weather.TemperatureF is < -100 or > 150 || weather.FeelsLikeF is < -100 or > 150 ||
            weather.WindSpeed is < 0 or > 200 ||
            weather.RainChance is < 0 or > 100)
            return BadRequest("Invalid weather values.");

        var analysis = WeatherAnalyzer.AnalyzeWeather(
            weather.FeelsLikeF,
            weather.Code,
            weather.RainChance,
            weather.WindSpeed
        );

        _logger.LogInformation(
            "Weather received: {Temp}F (feels {Feels}F), wind {Wind} mph, code {Code}, rain {Rain}%",
            weather.TemperatureF,
            weather.FeelsLikeF,
            weather.WindSpeed,
            weather.Code,
            weather.RainChance
        );

        _logger.LogInformation(
            "Weather analysis: Temperature {Temperature}, Precipitation {Precipitation}, Rain probability {RainProbability}, Wind {Wind}",
            analysis.Temperature,
            analysis.Precipitation,
            analysis.RainProbability,
            analysis.Wind
        );

        var requirements = ClothingRequirementGenerator.GenerateRequirements(analysis);
        var articles = (await _articles.GetAllAsync(CurrentUserEmail, ct)).ToList();

        foreach (var article in articles)
        {
            if (ArticleMatcher.IsWarmLayer(article))
            {
                _logger.LogInformation(
                    "Warm layer detected: {Name}",
                    article.Name
                );
            }
        }

        foreach (var requirement in requirements)
        {
            var matches = articles
                .Where(a => a.Category == requirement.Category)
                .Where(a => !requirement.RequiresWarmLayer || ArticleMatcher.IsWarmLayer(a))
                .ToList();

            _logger.LogInformation(
                "Requirement {Category} ({Reason}) matched {Count} articles",
                requirement.Category,
                requirement.Reason,
                matches.Count
            );
        }

        foreach (var requirement in requirements)
        {
            _logger.LogInformation(
                "Clothing requirement: {Category} - {Reason}",
                requirement.Category,
                requirement.Reason
            );
        }

        return Ok();
    }

    [HttpPut("article/{id:int}")]
    public async Task<IActionResult> UpdateArticle(int id, ArticleUpdateDto update, CancellationToken ct)
    {
        Category? category = null;
        if (update.Category is not null)
        {
            if (!Enum.TryParse<Category>(update.Category, true, out var parsed) || !Enum.IsDefined(parsed))
                return BadRequest("Invalid category.");
            category = parsed;
        }

        var updated = await _articles.UpdateAsync(
            CurrentUserEmail, id, update.Name, update.Description, update.Palette, category, ct);

        return updated is null ? NotFound() : Ok(updated.ToDto());
    }

    [HttpDelete("article/{id:int}")]
    public async Task<IActionResult> DeleteArticle(int id, CancellationToken ct)
    {
        var deleted = await _articles.DeleteAsync(CurrentUserEmail, id, ct);
        return deleted ? NoContent() : NotFound();
    }

    [HttpDelete("outfit/{id:int}")]
    public async Task<IActionResult> DeleteOutfit(int id, CancellationToken ct)
    {
        var user = User.Claims.First(c => c.Type == "Email").Value;

        var deleted = await _outfits.DeleteAsync(user, id, ct);

        return deleted ? NoContent() : NotFound();
    }
}

public record ArticleUpdateDto(string? Name, string? Description, string? Palette, string? Category);