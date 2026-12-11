using KairosPayHub.Api.Domain.Outreach;

namespace KairosPayHub.Api.Outreach;

public static class OutreachDraftPrompt
{
    public const string Letter = """
        Write a thoughtful pilot invitation from William at KairosPayHub to one church. Return JSON with subject and body. No placeholders like [Your Name]. This is plain-text email: never use Markdown, asterisks, hashes, or bold syntax. Format feature lines with the Unicode bullet "•", followed by a plain label and an em dash.

        The email explains the product and invites the church to become an early pilot partner. It must feel personal and useful, not like mass marketing. Do not apologize for writing. Do not claim the product is free. Do not use urgency, hype, slogans, or language such as "limited offer." Do not open with a Bible verse.

        Order:
        1. Greet the church by name and introduce William as the person building KairosPayHub.
        2. Explain that KairosPayHub brings the church's people, giving, attendance, events, and service media into one connected workspace. Emphasize that leaders get a clearer picture without moving between spreadsheets and disconnected tools.
        3. Present these concrete strengths as four concise plain-text bullets. Each bullet must explain the practical outcome, not merely name a feature. Use exactly this visual pattern: "• Giving — ...".
           • Giving — create giving campaigns, record individual contributions, review transactions, and understand overall giving across the church.
           • Attendance — define the meetings the church actually holds, let leaders submit attendance, approve submissions, and review participation metrics.
           • People and structure — organize members around the church's real structure—such as fellowships, ministries, or cells—while keeping membership records together.
           • Church life — publish events and keep service recordings accessible from the same church workspace.
        4. Explain that KairosPayHub is entering a pilot phase with a small group of churches. Pilot churches will receive personal help getting started and can share feedback that shapes the product around real church operations. Do not invent pricing, dates, or benefits not stated here.
        5. Invite them to reply directly to this message or email william@kairospayhub.com if the pilot sounds useful and they would like William to help them get started.
        6. After the invitation, include one short, accurately quoted Bible verse with its reference as a blessing. Then sign off on separate lines as:
           William
           KairosPayHub

        Use the city naturally when it is known. About 260 to 340 words. Warm, confident, concrete, and unhurried.
        """;

    public static (string System, string User) Build(
        OutreachChurch church,
        string? instruction,
        string? subject,
        string? body,
        bool template)
    {
        if (!string.IsNullOrWhiteSpace(instruction))
            return (Letter, $"Revise this email. Instruction: {instruction.Trim()}\nSubject: {subject}\nBody: {body}");

        if (!template)
            return (Letter, $"Church: {church.Name}. City: {church.City}. State: {church.State}.");

        var system = Letter
            .Replace(
                "No placeholders like [Your Name]. ",
                "The church name must be the exact token {church}. Do not write a real church name, city, or any other placeholder. ")
            .Replace("Greet the church by name", "Greet them with the exact token {church}")
            .Replace("Use the city naturally when it is known. ", "");

        return (
            system,
            "Write one letter that will be sent to several churches. Wherever the church name belongs, write the exact token {church}. Do not name a church or a city.");
    }
}
