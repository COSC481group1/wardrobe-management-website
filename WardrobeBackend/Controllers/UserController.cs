using Microsoft.AspNetCore.Mvc;
using WardrobeBackend.Services;

namespace WardrobeBackend.Controllers;

[ApiController]
[Route("[controller]")]
public class UserController(IAuthService auth) : ControllerBase
{
    [HttpPost("CreateAccount")]
    public async Task<IActionResult> CreateUser(string username, string password, CancellationToken ct)
    {
        var result = await auth.RegisterAsync(username, password, ct);

        return result switch
        {
            RegistrationResult.Success => Ok(),
            RegistrationResult.EmailTaken => Conflict(new { message = "An account with that email already exists." }),
            _ => BadRequest(new { message = "Email and password are required." })
        };
    }

    [HttpGet("SignIn")]
    public async Task<IActionResult> SignIn(string username, string password, CancellationToken ct)
    {
        var tokens = await auth.SignInAsync(username, password, ct);

        return tokens is null
            ? BadRequest()
            : Ok(new { token = tokens.Token, refreshToken = tokens.RefreshToken });
    }

    [HttpPost("Refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken))
            return Unauthorized();

        var tokens = await auth.RefreshAsync(request.RefreshToken, ct);

        return tokens is null
            ? Unauthorized(new { message = "Refresh token is invalid or expired." })
            : Ok(new { token = tokens.Token, refreshToken = tokens.RefreshToken });
    }

    [HttpPost("Logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(request.RefreshToken))
            await auth.LogoutAsync(request.RefreshToken, ct);

        return Ok(new { message = "Logged out." });
    }
}

public class RefreshRequest
{
    public string? RefreshToken { get; set; }
}