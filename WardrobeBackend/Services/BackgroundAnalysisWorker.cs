using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace WardrobeBackend.Services;

public sealed class BackgroundAnalysisWorker(
    IBackgroundAnalysisQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<BackgroundAnalysisWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var job = await queue.DequeueAsync(stoppingToken);

                using var scope = scopeFactory.CreateScope();

                var articles = scope.ServiceProvider
                    .GetRequiredService<IArticleService>();

                await articles.AnalyzeExistingAsync(
                    job.Username,
                    job.ArticleId,
                    job.S3Key,
                    stoppingToken);

                logger.LogInformation(
                    "Finished AI analysis for article {ArticleId}",
                    job.ArticleId);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Background clothing analysis failed");
            }
        }
    }
}