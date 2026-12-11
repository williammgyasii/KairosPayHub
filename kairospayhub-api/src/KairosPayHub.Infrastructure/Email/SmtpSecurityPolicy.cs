using MailKit.Security;

namespace KairosPayHub.Api.Email;

public static class SmtpSecurityPolicy
{
    private const int ImplicitTlsPort = 465;

    public static SecureSocketOptions For(int port, bool useTls) =>
        port == ImplicitTlsPort ? SecureSocketOptions.SslOnConnect
        : useTls ? SecureSocketOptions.StartTls
        : SecureSocketOptions.None;
}
