using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using KairosPayHub.Api.Domain.Outreach;
using Microsoft.Extensions.Options;

namespace KairosPayHub.Api.Outreach;

public interface IOutreachDraftWriter
{
    Task<OutreachDraft> WriteAsync(OutreachChurch church, CancellationToken ct, string? instruction = null, string? subject = null, string? body = null, bool template = false);
}

public sealed record OutreachDraft(string Subject, string Body);

public class OutreachDraftWriter(HttpClient http, IOptions<OutreachOptions> options) : IOutreachDraftWriter
{
    public async Task<OutreachDraft> WriteAsync(
        OutreachChurch church,
        CancellationToken ct,
        string? instruction = null,
        string? subject = null,
        string? body = null,
        bool template = false)
    {
        var (system, user) = OutreachDraftPrompt.Build(church, instruction, subject, body, template);
        var key = options.Value.OpenAiApiKey;
        if (string.IsNullOrWhiteSpace(key))
            throw new InvalidOperationException("Outreach draft writer is not configured.");

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.openai.com/v1/chat/completions");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        request.Content = JsonContent.Create(new
        {
            model = "gpt-4o-mini",
            response_format = new { type = "json_object" },
            messages = new object[]
            {
                new
                {
                    role = "system",
                    content = system,
                },
                new
                {
                    role = "user",
                    content = user,
                },
            },
        });

        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var failure = await response.Content.ReadAsStringAsync(ct);
            var reason = "A draft could not be written.";
            try
            {
                var error = JsonSerializer.Deserialize<JsonElement>(failure);
                if (error.TryGetProperty("error", out var errorBody) && errorBody.TryGetProperty("message", out var message))
                    reason = message.GetString() ?? reason;
            }
            catch (JsonException)
            {
            }

            throw new InvalidOperationException(reason);
        }
        var payload = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
        var text = payload.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString()
            ?? throw new InvalidOperationException("The draft came back empty.");
        var draft = JsonSerializer.Deserialize<DraftJson>(text, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidOperationException("The draft came back empty.");
        if (string.IsNullOrWhiteSpace(draft.Subject) || string.IsNullOrWhiteSpace(draft.Body))
            throw new InvalidOperationException("The draft came back empty.");
        return new OutreachDraft(draft.Subject.Trim(), draft.Body.Trim());
    }

    private sealed record DraftJson(string? Subject, string? Body);
}
