using KairosPayHub.Api.Email;
using MailKit.Security;

namespace KairosPayHub.Tests.Unit;

public class SmtpSecurityPolicyTests
{
    [Fact]
    public void Port_465_uses_implicit_tls_as_cloudflare_email_requires()
    {
        Assert.Equal(SecureSocketOptions.SslOnConnect, SmtpSecurityPolicy.For(port: 465, useTls: true));
    }

    [Fact]
    public void Port_465_uses_implicit_tls_even_when_use_tls_is_off()
    {
        Assert.Equal(SecureSocketOptions.SslOnConnect, SmtpSecurityPolicy.For(port: 465, useTls: false));
    }

    [Fact]
    public void Submission_port_with_tls_requires_starttls()
    {
        Assert.Equal(SecureSocketOptions.StartTls, SmtpSecurityPolicy.For(port: 587, useTls: true));
    }

    [Fact]
    public void Tls_off_on_a_plain_port_sends_unencrypted_for_local_mail_catchers()
    {
        Assert.Equal(SecureSocketOptions.None, SmtpSecurityPolicy.For(port: 1025, useTls: false));
    }
}
