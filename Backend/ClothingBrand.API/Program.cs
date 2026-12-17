using ClothingBrand.API.Data;
using ClothingBrand.API.Demo;
using ClothingBrand.API.Hubs;
using ClothingBrand.API.Middleware;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using ClothingBrand.API.ServicesRepo.Repositories;
using ClothingBrand.API.ServicesRepo.EmailProviders;
using Dapper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using System.Text;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.FileProviders;

// Configure Serilog
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(new ConfigurationBuilder()
        .SetBasePath(Directory.GetCurrentDirectory())
        .AddJsonFile("appsettings.json")
        .Build())
    .CreateLogger();

try
{
    Log.Information("Starting ClothingBrand API");

    var builder = WebApplication.CreateBuilder(args);

    // Add Serilog
    builder.Host.UseSerilog();

    // Add services to the container
    builder.Services.AddControllers();
    builder.Services.AddEndpointsApiExplorer();

    // Configure Swagger/OpenAPI
    builder.Services.AddSwaggerGen(options =>
    {
        // Enable XML comments for better documentation
        var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
        var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
        if (File.Exists(xmlPath))
        {
            options.IncludeXmlComments(xmlPath);
        }
    });

    // Add Dapper Context
    builder.Services.AddSingleton<DapperContext>();
    builder.Services.AddScoped<DemoDatabase>();

    // Configure JWT Authentication
    var jwtSettings = builder.Configuration.GetSection("JwtSettings");
    var secretKey = jwtSettings["SecretKey"] ?? throw new InvalidOperationException("JWT SecretKey is not configured");

    // The key in appsettings.json is in the source code, so anyone with the code could sign themselves
    // in as an admin. It is for developing only; a live shop gets its own from the server's settings.
    var sourceKey = new ConfigurationBuilder().SetBasePath(builder.Environment.ContentRootPath).AddJsonFile("appsettings.json").Build()["JwtSettings:SecretKey"];
    if (!builder.Environment.IsDevelopment() && (secretKey == sourceKey || Encoding.UTF8.GetByteCount(secretKey) < 32))
        throw new InvalidOperationException("Set JwtSettings__SecretKey to a private random value of at least 32 characters.");

    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings["Issuer"],
            ValidAudience = jwtSettings["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
            ClockSkew = TimeSpan.Zero
        };
        options.Events = new JwtBearerEvents
        {
            // Browsers cannot add headers to a WebSocket, so live chat sends its token in the address.
            OnMessageReceived = context =>
            {
                if (context.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                    context.Token = context.Request.Query["access_token"];
                return Task.CompletedTask;
            }
        };
    });

    builder.Services.AddAuthorization();
    builder.Services.AddMemoryCache();
    builder.Services.AddSingleton<UserTokens>();
    builder.Services.AddSingleton<CodeAttempts>();
    builder.Services.AddRateLimits();

    // Configure CORS for Angular frontend
    var allowedOrigins = builder.Configuration.GetValue<string>("AllowedOrigins") ?? "http://localhost:4200";
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowAngular", policy =>
        {
            policy.WithOrigins(allowedOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries))
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
    });

    // Add Response Caching
    builder.Services.AddResponseCaching();

    // SignalR for in-app chat
    builder.Services.AddSignalR();

    // Background sweep that auto-purges stale chat conversations on a timer.
    builder.Services.AddHostedService<ChatCleanupHostedService>();

    // Add HTTP Context Accessor
    builder.Services.AddHttpContextAccessor();

    // Register repositories and services
    builder.Services.AddScoped<ICategory, CategoryRepo>();
    builder.Services.AddScoped<IProductTypePreset, ProductTypePresetRepo>();
    builder.Services.AddScoped<IAdminAlert, AdminAlertRepo>();
    builder.Services.AddScoped<IProduct, ProductRepo>();
    builder.Services.AddScoped<IUser, UserRepo>();
    builder.Services.AddScoped<IOrder, OrderRepo>();
    builder.Services.AddScoped<ICart, CartRepo>();
    builder.Services.AddScoped<IReview, ReviewRepo>();
    builder.Services.AddScoped<IReturn, ReturnRepo>();
    builder.Services.AddScoped<IDatabaseAdmin, DatabaseAdminRepo>();
    builder.Services.AddScoped<IReports, ReportsRepo>();
    builder.Services.AddScoped<INotification, NotificationRepo>();
    builder.Services.AddScoped<IBrandSettings, BrandSettingsRepo>();
    builder.Services.AddScoped<IErrorLog, ErrorLogRepo>();
    builder.Services.AddScoped<IBanner, BannerRepo>();
    builder.Services.AddScoped<IStorefront, StorefrontRepo>();
    builder.Services.AddScoped<IMenuAccess, MenuAccessRepo>();
    builder.Services.AddScoped<IDelivery, DeliveryRepo>();
    builder.Services.AddScoped<ITaxClass, TaxClassRepo>();
    builder.Services.AddScoped<IChat, ChatRepo>();
    builder.Services.AddScoped<IContactMessage, ContactMessageRepo>();
    builder.Services.AddScoped<IStockNotification, StockNotificationRepo>();
    builder.Services.AddScoped<ISizeChart, SizeChartRepo>();

    // Payment gateways — abstraction lets us plug in Stripe/PayU/Cashfree later
    // by adding a new IPaymentProvider implementation here. PaymentProviderFactory
    // discovers all of them automatically by enumerating the DI container.
    var keys = builder.Services.AddDataProtection();
    if (builder.Configuration["DataProtection:KeysPath"] is { Length: > 0 } keysPath)
    {
        // Saved Razorpay keys are locked with these. Kept outside the app's folder, and under a fixed
        // name, so they still open after the next release is installed in a new folder.
        keys.SetApplicationName("ClothingBrand").PersistKeysToFileSystem(new DirectoryInfo(keysPath));
    }
    builder.Services.AddScoped<OnlinePayments>();
    builder.Services.AddSingleton<IPaymentSecretProtector, PaymentSecretProtector>();
    builder.Services.AddScoped<IPaymentGateway, PaymentGatewayRepo>();
    builder.Services.AddScoped<IPaymentProvider, RazorpayProvider>();
    builder.Services.AddScoped<IPaymentProviderFactory, PaymentProviderFactory>();

    // Promo codes (per-product, validated server-side at apply + checkout time)
    builder.Services.AddScoped<IPromoCode, PromoCodeRepo>();

    // Email Service - HTTP Clients for email providers
    builder.Services.AddHttpClient("Brevo");
    builder.Services.AddHttpClient("Resend");

    // Email Service - Providers and main service
    builder.Services.AddScoped<BrevoEmailProvider>();
    builder.Services.AddScoped<ResendEmailProvider>();
    builder.Services.AddScoped<IEmailService, EmailServiceRepo>();

    // WhatsApp and SMS: order updates are queued in the database and sent in the background.
    builder.Services.AddHttpClient<MessageSender>(client => client.Timeout = TimeSpan.FromSeconds(20));
    builder.Services.AddSingleton<MessageSignal>();
    builder.Services.AddScoped<IMessaging, MessagingRepo>();
    builder.Services.AddHostedService<MessageDispatcher>();

    var app = builder.Build();

    // ADD THIS: Configure Forwarded Headers //Added on 2024-06-15 to handle reverse proxy scenarios (e.g., Nginx, Apache)
    app.UseForwardedHeaders(new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
    });

    // 1. Get the path to wwwroot/uploads
    // This automatically points to /var/www/dotnet-api/wwwroot/uploads on Linux
    var uploadsPath = Path.Combine(app.Environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads");

    // 2. Ensure the directory exists
    if (!Directory.Exists(uploadsPath))
    {
        Directory.CreateDirectory(uploadsPath);
    }

    // 3. Serve the files from that specific folder
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(uploadsPath),
        RequestPath = "/uploads" // This means your URL will be domain.com/uploads/image.jpg
    });

    // Also keep the default UseStaticFiles so your Angular/Static files in wwwroot still work
    app.UseStaticFiles(); 

    // Configure the HTTP request pipeline
    // Add custom middleware for error handling and logging
    app.UseMiddleware<ErrorHandlingMiddleware>();
    app.UseMiddleware<RequestLoggingMiddleware>();

    // A list of every address of the API: for developers, not for visitors of a live shop.
    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "Clothing Brand API v1");
            options.RoutePrefix = string.Empty; // Set Swagger UI at app root
        });
    }

    // Temporarily disable HTTPS redirection for development
    // app.UseHttpsRedirection();

    // Add Serilog request logging
    app.UseSerilogRequestLogging();

    // Enable static files
    app.UseStaticFiles();

    app.UseCors("AllowAngular");

    app.UseRateLimiter();

    // Before demo mode: accounts always come from the real store.
    app.UseAuthentication();
    app.UseMiddleware<IdentityMiddleware>();
    app.UseDemoMode();
    app.UseAuthorization();

    app.UseResponseCaching();

    app.MapControllers();
    app.MapHub<ChatHub>("/hubs/chat");

    // Health check endpoint
    app.MapGet("/api/health", async (DapperContext database, ILogger<Program> logger) =>
    {
        try
        {
            // Without its database the API runs but the shop does not.
            using var connection = database.CreateConnection();
            await connection.ExecuteScalarAsync("SELECT 1");
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Health check: the database does not answer");
            return Results.Json(new { status = "Unhealthy", timestamp = DateTime.UtcNow }, statusCode: 503);
        }
        return Results.Ok(new
        {
            status = "Healthy",
            timestamp = DateTime.UtcNow,
            service = "ClothingBrand API",
            version = "1.0.0"
        });
    })
    .WithName("HealthCheck")
    .WithTags("Health");

    Log.Information("ClothingBrand API started successfully");

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application start-up failed");
    throw;
}
finally
{
    Log.CloseAndFlush();
}
