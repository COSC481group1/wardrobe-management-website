using System.Security.Cryptography;
using Microsoft.AspNetCore.Cryptography.KeyDerivation;

namespace WardrobeBackend.Services;

public interface IPasswordHasher
{
    /// <summary>Hashes a password with a new random salt. Both values are base64 strings, ready to store.</summary>
    (string Hash, string Salt) Hash(string password);

    /// <summary>Checks a password against a stored base64 hash and salt.</summary>
    bool Verify(string password, string hash, string salt);

    /// <summary>
    /// Does the same work as Verify against a throwaway hash. Call it when the user doesn't exist,
    /// so that sign-in takes about the same time whether or not the email is registered.
    /// </summary>
    void VerifyAgainstDummy(string password);
}

public sealed class PasswordHasher : IPasswordHasher
{
    // Do not change these without a migration plan: existing hashes were made with these exact values.
    private const int SaltBytes = 128 / 8;
    private const int HashBytes = 256 / 8;
    private const int Iterations = 600_000;

    public (string Hash, string Salt) Hash(string password)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(SaltBytes);
        return (Convert.ToBase64String(Derive(password, salt)), Convert.ToBase64String(salt));
    }

    public bool Verify(string password, string hash, string salt)
    {
        byte[] expected = Convert.FromBase64String(hash);
        byte[] actual = Derive(password, Convert.FromBase64String(salt));
        return CryptographicOperations.FixedTimeEquals(expected, actual);
    }

    private static readonly Lazy<(byte[] Hash, byte[] Salt)> Dummy = new(() =>
    {
        byte[] salt = RandomNumberGenerator.GetBytes(SaltBytes);
        return (Derive("not-a-real-password", salt), salt);
    });

    public void VerifyAgainstDummy(string password)
    {
        var (hash, salt) = Dummy.Value;
        CryptographicOperations.FixedTimeEquals(hash, Derive(password, salt));
    }

    private static byte[] Derive(string password, byte[] salt) =>
        KeyDerivation.Pbkdf2(
            password: password,
            salt: salt,
            prf: KeyDerivationPrf.HMACSHA256,
            iterationCount: Iterations,
            numBytesRequested: HashBytes);
}