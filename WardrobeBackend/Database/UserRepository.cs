using Npgsql;
using WardrobeBackend.Entities;
using WardrobeBackend.Services;

namespace WardrobeBackend.Repositories;

public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email, CancellationToken ct = default);

    Task<bool> CreateAsync(User user, CancellationToken ct = default);
}

public sealed class UserRepository(IDbConnectionFactory connectionFactory) : IUserRepository
{
    private const string SelectByEmailSql = @"
        SELECT email, password_hash, password_salt
        FROM users
        WHERE email = @email";

    private const string InsertSql = @"
        INSERT INTO users (email, password_hash, password_salt)
        VALUES (@email, @password_hash, @password_salt);";

    public async Task<User?> GetByEmailAsync(string email, CancellationToken ct = default)
    {
        await using var conn = await connectionFactory.CreateConnectionAsync();
        await using var cmd = new NpgsqlCommand(SelectByEmailSql, conn);
        cmd.Parameters.AddWithValue("email", email);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            return null;

        return new User
        {
            Email = reader.GetString(0),
            PasswordHash = reader.GetString(1),
            PasswordSalt = reader.GetString(2),
        };
    }

    public async Task<bool> CreateAsync(User user, CancellationToken ct = default)
    {
        await using var conn = await connectionFactory.CreateConnectionAsync();
        await using var cmd = new NpgsqlCommand(InsertSql, conn);
        cmd.Parameters.AddWithValue("email", user.Email);
        cmd.Parameters.AddWithValue("password_hash", user.PasswordHash);
        cmd.Parameters.AddWithValue("password_salt", user.PasswordSalt);

        try
        {
            await cmd.ExecuteNonQueryAsync(ct);
            return true;
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return false;
        }
    }
}