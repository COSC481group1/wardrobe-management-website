using Npgsql;
using WardrobeBackend.Services;

namespace WardrobeBackend.Repositories;

public interface IRefreshTokenRepository
{
    Task SaveAsync(string email, string tokenHash, DateTime expiresAtUtc, CancellationToken ct = default);

    Task<string?> GetEmailIfValidAsync(string tokenHash, CancellationToken ct = default);

    Task<string?> ConsumeAsync(string tokenHash, CancellationToken ct = default);

    Task<bool> RevokeAsync(string tokenHash, CancellationToken ct = default);
}

public sealed class RefreshTokenRepository(IDbConnectionFactory connectionFactory) : IRefreshTokenRepository
{
    private const string InsertSql = @"
        INSERT INTO refresh_tokens (email, token_hash, expires_at)
        VALUES (@email, @token_hash, @expires_at);";

    private const string SelectValidEmailSql = @"
        SELECT email
        FROM refresh_tokens
        WHERE token_hash = @token_hash
          AND expires_at > NOW()
          AND revoked_at IS NULL;";

    private const string ConsumeSql = @"
        UPDATE refresh_tokens
        SET revoked_at = NOW()
        WHERE token_hash = @token_hash
          AND expires_at > NOW()
          AND revoked_at IS NULL
        RETURNING email;";

    private const string RevokeSql = @"
        UPDATE refresh_tokens
        SET revoked_at = NOW()
        WHERE token_hash = @token_hash
          AND revoked_at IS NULL;";

    public async Task SaveAsync(string email, string tokenHash, DateTime expiresAtUtc, CancellationToken ct = default)
    {
        await using var conn = await connectionFactory.CreateConnectionAsync();
        await using var cmd = new NpgsqlCommand(InsertSql, conn);
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("token_hash", tokenHash);
        cmd.Parameters.AddWithValue("expires_at", expiresAtUtc);

        await cmd.ExecuteNonQueryAsync(ct);
    }

    public Task<string?> GetEmailIfValidAsync(string tokenHash, CancellationToken ct = default) =>
        QueryEmailAsync(SelectValidEmailSql, tokenHash, ct);

    public Task<string?> ConsumeAsync(string tokenHash, CancellationToken ct = default) =>
        QueryEmailAsync(ConsumeSql, tokenHash, ct);

    public async Task<bool> RevokeAsync(string tokenHash, CancellationToken ct = default)
    {
        await using var conn = await connectionFactory.CreateConnectionAsync();
        await using var cmd = new NpgsqlCommand(RevokeSql, conn);
        cmd.Parameters.AddWithValue("token_hash", tokenHash);

        return await cmd.ExecuteNonQueryAsync(ct) > 0;
    }

    private async Task<string?> QueryEmailAsync(string sql, string tokenHash, CancellationToken ct)
    {
        await using var conn = await connectionFactory.CreateConnectionAsync();
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("token_hash", tokenHash);

        return await cmd.ExecuteScalarAsync(ct) as string;
    }
}