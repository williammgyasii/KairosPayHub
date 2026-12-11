using KairosPayHub.Api.Domain.Outreach;
using KairosPayHub.Api.Outreach;

namespace KairosPayHub.Tests.Unit;

public class OutreachDraftPromptTests
{
    private static readonly OutreachChurch Hope = new() { Name = "Hope Church", City = "Baltimore", State = "MD" };

    [Fact]
    public void A_single_church_draft_names_that_church()
    {
        var (_, user) = OutreachDraftPrompt.Build(Hope, null, null, null, template: false);

        Assert.Contains("Hope Church", user);
        Assert.Contains("Baltimore", user);
    }

    [Fact]
    public void A_batch_template_uses_the_church_token_and_hides_the_real_name()
    {
        var (system, user) = OutreachDraftPrompt.Build(Hope, null, null, null, template: true);
        var prompt = system + user;

        Assert.Contains("{church}", system);
        Assert.Contains("{church}", user);
        Assert.DoesNotContain("Hope Church", prompt);
        Assert.DoesNotContain("Baltimore", prompt);
    }
}
