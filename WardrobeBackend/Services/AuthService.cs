using WardrobeBackend.Entities;
using WardrobeBackend.Repositories;

namespace WardrobeBackend.Services;

public sealed record AuthTokens(string Token, string RefreshToken);

public enum RegistrationResult
{
    Success,
    InvalidInput,
    EmailTaken
}

public interface IAuthService
{
    Task<RegistrationResult> RegisterAsync(string email, string password, CancellationToken ct = default);
    Task<AuthTokens?> SignInAsync(string email, string password, CancellationToken ct = default);
    Task<AuthTokens?> RefreshAsync(string refreshToken, CancellationToken ct = default);
    Task LogoutAsync(string refreshToken, CancellationToken ct = default);
}

public sealed class AuthService(
    IUserRepository users,
    IRefreshTokenRepository refreshTokens,
    IPasswordHasher hasher,
    IRefreshTokenService refreshTokenService,
    ITokenProvider tokenProvider) : IAuthService
{
    private const int RefreshTokenDays = 30;

    public async Task<RegistrationResult> RegisterAsync(string email, string password, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password))
            return RegistrationResult.InvalidInput;

        var (hash, salt) = hasher.Hash(password);
        bool created = await users.CreateAsync(
            new User { Email = email, PasswordHash = hash, PasswordSalt = salt }, ct);

        return created ? RegistrationResult.Success : RegistrationResult.EmailTaken;
    }

    public async Task<AuthTokens?> SignInAsync(string email, string password, CancellationToken ct = default)
    {
        var user = await users.GetByEmailAsync(email, ct);

        if (user is null)
        {
            hasher.VerifyAgainstDummy(password);
            return null;
        }

        if (!hasher.Verify(password, user.PasswordHash, user.PasswordSalt))
            return null;

        return await IssueTokensAsync(email, ct);
    }

    public async Task<AuthTokens?> RefreshAsync(string refreshToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
            return null;

        string? email = await refreshTokens.ConsumeAsync(refreshTokenService.HashToken(refreshToken), ct);

        return email is null ? null : await IssueTokensAsync(email, ct);
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(refreshToken))
            await refreshTokens.RevokeAsync(refreshTokenService.HashToken(refreshToken), ct);
    }

    private async Task<AuthTokens> IssueTokensAsync(string email, CancellationToken ct)
    {
        string accessToken = tokenProvider.CreateToken(email);
        string refreshToken = tokenProvider.CreateRefreshToken();

        await refreshTokens.SaveAsync(
            email,
            refreshTokenService.HashToken(refreshToken),
            DateTime.UtcNow.AddDays(RefreshTokenDays),
            ct);

        return new AuthTokens(accessToken, refreshToken);
    }
}