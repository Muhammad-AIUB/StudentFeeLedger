using StudentFeeLedger.Api.Configuration;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddPostgres(builder.Configuration);
builder.Services.AddRedis(builder.Configuration);
builder.Services.AddControllers();

// Browser origins allowed to call the API directly (comma separated; env: Cors__AllowedOrigins).
// Lets the frontend use an absolute VITE_API_BASE_URL. "*" allows any origin.
var allowedOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? "")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (allowedOrigins.Contains("*")) p.AllowAnyOrigin();
    else p.WithOrigins(allowedOrigins);
    p.AllowAnyHeader().AllowAnyMethod();
}));

var app = builder.Build();

app.UseCors();
app.MapControllers();

app.Run();

// Exposes the entry point to WebApplicationFactory in the test project.
public partial class Program { }
