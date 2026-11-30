
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.IdentityModel.Tokens;
using NSwag;
using NSwag.AspNetCore;
using NSwag.Generation.Processors.Security;
using System.Text;
using WardrobeBackend.Controllers;
using YamlDotNet.Serialization;
using WardrobeBackend.Config;
using WardrobeBackend.Services;
using Microsoft.AspNetCore.Cryptography.KeyDerivation;
using System.Security.Cryptography;
using Npgsql;
using Amazon.S3;
using AwsS3.Models;
using AwsS3.Services;
using Amazon.Lambda;
using Amazon.Lambda.Model;
using Amazon.Extensions.NETCore.Setup; 
using Amazon;  
using WardrobeBackend.Repositories;

namespace WardrobeBackend
{
    public class Program
    {
        public const string Me = @"https://localhost:7163/";

        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            builder.Services.Configure<DatabaseOptions>(builder.Configuration.GetSection("Database"));
            builder.Services.Configure<S3Options>(builder.Configuration.GetSection(S3Options.SectionName));

            builder.Services.AddHostedService<BackgroundAnalysisWorker>();
            builder.Services.AddAWSService<IAmazonLambda>(new AWSOptions { Region = RegionEndpoint.USEast2 });
            builder.Services.AddAWSService<IAmazonS3>();

            builder.Services.AddSingleton<IDbConnectionFactory, RdsIamConnectionFactory>();
            builder.Services.AddSingleton<IPasswordHasher, PasswordHasher>();
            builder.Services.AddSingleton<IRefreshTokenService, RefreshTokenService>();
            builder.Services.AddSingleton<IBackgroundAnalysisQueue, BackgroundAnalysisQueue>();

            builder.Services.AddScoped<IAWSServices, AWSServices>();
            builder.Services.AddScoped<IArticleAnalysisService, ArticleAnalysisService>();
            builder.Services.AddScoped<IArticleService, ArticleService>();
            builder.Services.AddScoped<IArticleRepository, ArticleRepository>();
            builder.Services.AddScoped<IOutfitRepository, OutfitRepository>();
            builder.Services.AddScoped<IOutfitService, OutfitService>();
            builder.Services.AddScoped<IUserRepository, UserRepository>();
            builder.Services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
            builder.Services.AddScoped<IAuthService, AuthService>();
            
            builder.Services.AddControllers().AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
            });

            builder.Services.AddSwaggerDocument(document =>
            {
                document.AddSecurity("JWT", Enumerable.Empty<string>(),
                    new OpenApiSecurityScheme
                    {
                        Type = OpenApiSecuritySchemeType.ApiKey,
                        Name = "Authorization",
                        Scheme = "Bearer",
                        BearerFormat = "JWT",
                        In = OpenApiSecurityApiKeyLocation.Header,
                        Description = "Type into the textbox: Bearer {your JWT token}."
                    });
                document.OperationProcessors.Add(
                    new AspNetCoreOperationSecurityScopeProcessor("JWT"));
            });

            builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).
                AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters()
                    {
                        ValidAlgorithms = new[]
                        {
                            SecurityAlgorithms.HmacSha256,
                        },
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidateLifetime = true,
                        ValidIssuer = Me,
                        ValidAudience = Me,
                        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TokenProvider.SecureKey)),                        
                   };
                });

            builder.Services.AddSingleton<ITokenProvider, TokenProvider>();
            builder.Services.AddScoped<RefreshTokenService>();

            var app = builder.Build();

            app.UseDefaultFiles();
            app.UseStaticFiles();

            app.UseAuthentication();
            app.UseAuthorization();
            app.UseOpenApi();
            
            var connectionFactory = app.Services.GetRequiredService<IDbConnectionFactory>();

            try
            {
                await using var warm = await connectionFactory.CreateConnectionAsync();
            }
            catch (Exception ex)
            {
                app.Logger.LogWarning(ex, "DB warm-up failed; first request may be slow");
            }

            app.UseSwaggerUi(settings =>
            {
                settings.SwaggerRoutes.Add(new SwaggerUiRoute("v1", "/swagger/v1/swagger.json"));
            });

            app.UseHttpsRedirection();
            app.MapControllers();

            app.Run();
        }
    } 
}