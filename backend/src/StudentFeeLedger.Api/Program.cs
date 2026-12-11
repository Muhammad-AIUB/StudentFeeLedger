using StudentFeeLedger.Api.Configuration;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddPostgres(builder.Configuration);
builder.Services.AddRedis(builder.Configuration);
builder.Services.AddControllers();

var app = builder.Build();

app.MapControllers();

app.Run();
