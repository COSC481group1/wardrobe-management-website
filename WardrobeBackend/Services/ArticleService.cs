using WardrobeBackend.Repositories;
using WardrobeBackend.Entities;

namespace WardrobeBackend.Services;

public interface IArticleService
{
    Task<IReadOnlyList<Article>> GetAllAsync(string user, CancellationToken ct = default);

    Task<Article?> SaveAsync(string user, Article article, CancellationToken ct = default);

    Task<Article> CreateFromUploadAsync(
        string user, string s3Key, Article article, CancellationToken ct = default);

    Task<Article> SaveFromUploadAsync(
        string user, string s3Key, Article article, CancellationToken ct = default);

    Task AnalyzeExistingAsync(
        string user, int articleId, string s3Key, CancellationToken ct = default);
}

public sealed class ArticleService(
    IArticleRepository repository,
    IArticleAnalysisService analysis) : IArticleService
{
    public Task<IReadOnlyList<Article>> GetAllAsync(string user, CancellationToken ct = default) =>
        repository.GetAllForUserAsync(user, ct);

    public async Task<Article?> SaveAsync(string user, Article article, CancellationToken ct = default)
    {
        if (article.ArticleId == 0)
            return await repository.CreateAsync(user, article, ct);

        return await repository.UpdateAsync(user, article, ct) ? article : null;
    }

    public Task<Article> CreateFromUploadAsync(string user, string s3Key, Article article, CancellationToken ct = default) =>
        repository.CreateWithImageAsync(user, article, Path.GetFileName(s3Key), ct);

    public async Task<Article> SaveFromUploadAsync(string user, string s3Key, Article article, CancellationToken ct = default)
    {
        var aiTimer = System.Diagnostics.Stopwatch.StartNew();

        await analysis.FillMissingFieldsAsync(article, s3Key, ct);

        aiTimer.Stop();
        Console.WriteLine($"AI analysis alone took {aiTimer.ElapsedMilliseconds} ms");

        var dbTimer = System.Diagnostics.Stopwatch.StartNew();

        var saved = await repository.CreateWithImageAsync(
            user, article, Path.GetFileName(s3Key), ct);

        dbTimer.Stop();
        Console.WriteLine($"Database save alone took {dbTimer.ElapsedMilliseconds} ms");

        return saved;
    }

    public async Task AnalyzeExistingAsync(string user, int articleId, string s3Key, CancellationToken ct = default)
    {
        var articles = await repository.GetAllForUserAsync(user, ct);

        var article = articles.FirstOrDefault(a => a.ArticleId == articleId);

        if (article is null)
            throw new InvalidOperationException(
                $"Article {articleId} was not found for user {user}.");

        await analysis.FillMissingFieldsAsync(article, s3Key, ct);

        var updated = await repository.UpdateAsync(user, article, ct);

        if (!updated)
            throw new InvalidOperationException(
                $"Failed to update article {articleId} after AI analysis.");
    }
}