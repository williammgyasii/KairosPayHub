#:package Aspire.Hosting.AppHost@17.0.1
#:package Aspire.Hosting.Dotnet@17.0.1
#:package Aspire.Hosting.JavaScript@17.0.1

var builder = DistributedApplication.CreateBuilder(args);

var dotEnv = ReadDotEnv(Path.Combine(builder.AppHostDirectory, ".env"));

var api = builder.AddDotnetProject("api", "kairospayhub-api/src/KairosPayHub.Api/KairosPayHub.Api.csproj")
    .WithEnvironment(context =>
    {
        foreach (var (key, value) in dotEnv)
            context.EnvironmentVariables[key] = value;
    })
    .WithHttpHealthCheck("/health");

// The API's Development CORS list and email links name port 5173.
builder.AddViteApp("web", "kairospayhub-frontend")
    .WithEndpoint("http", endpoint => endpoint.Port = 5173)
    .WithEnvironment("VITE_API_URL", api.GetEndpoint("http"))
    .WaitFor(api);

builder.Build().Run();

static Dictionary<string, string> ReadDotEnv(string path)
{
    var values = new Dictionary<string, string>();
    if (!File.Exists(path))
        return values;

    foreach (var raw in File.ReadLines(path))
    {
        var line = raw.Trim();
        if (line.Length == 0 || line.StartsWith('#'))
            continue;
        if (line.StartsWith("export "))
            line = line["export ".Length..];

        var separator = line.IndexOf('=');
        if (separator <= 0)
            continue;

        var value = line[(separator + 1)..].Trim();
        if (value.Length >= 2 && (value[0] == '"' || value[0] == '\'') && value[^1] == value[0])
            value = value[1..^1];
        values[line[..separator].Trim()] = value;
    }
    return values;
}
