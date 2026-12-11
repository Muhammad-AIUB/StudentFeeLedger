using StudentFeeLedger.Api.Configuration;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddPostgres(builder.Configuration);
builder.Services.AddRedis(builder.Configuration);
builder.Services.AddControllers();

var app = builder.Build();

app.MapControllers();

app.Run();

// Exposes the entry point to WebApplicationFactory in the test project.
public partial class Program { }
