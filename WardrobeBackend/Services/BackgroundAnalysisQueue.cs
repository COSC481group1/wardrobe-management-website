
using System.Threading.Channels;

namespace WardrobeBackend.Services;

public record ClothingAnalysisJob(
    string Username,
    int ArticleId,
    string S3Key
);

public interface IBackgroundAnalysisQueue
{
    ValueTask QueueAsync(ClothingAnalysisJob job);

    ValueTask<ClothingAnalysisJob> DequeueAsync(
        CancellationToken ct
    );
}

public sealed class BackgroundAnalysisQueue : IBackgroundAnalysisQueue
{
    private readonly Channel<ClothingAnalysisJob> _queue =
        Channel.CreateUnbounded<ClothingAnalysisJob>();

    public ValueTask QueueAsync(ClothingAnalysisJob job)
    {
        return _queue.Writer.WriteAsync(job);
    }

    public ValueTask<ClothingAnalysisJob> DequeueAsync(
        CancellationToken ct
    )
    {
        return _queue.Reader.ReadAsync(ct);
    }
}
