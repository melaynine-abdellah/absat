from django.core.mail import send_mail
from django.conf import settings


def send_verification_email(user):
    """Generate a verification token and email it to the user."""
    token = user.generate_verification_token()
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3001')
    verify_url = f"{frontend_url}/verify-email?token={token}"

    subject = "Verify your MPP account"

    text_body = (
        f"Hi {user.full_name},\n\n"
        "Your account has been created on the Media Production Platform.\n\n"
        f"Please verify your email address:\n{verify_url}\n\n"
        "This link expires in 72 hours.\n\n"
        "The MPP Team"
    )

    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#07070A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center" style="padding:48px 16px;">
      <table width="480" cellpadding="0" cellspacing="0"
             style="background:#121219;border:1px solid #252534;border-radius:16px;overflow:hidden;">

        <!-- Header -->
        <tr>
          <td style="padding:32px 32px 0;border-bottom:1px solid #1A1A24;">
            <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:.1em;
                      text-transform:uppercase;color:#525270;">Media Production Platform</p>
            <h1 style="margin:0 0 24px;font-size:24px;font-weight:900;color:#C9A84C;">
              Verify your email
            </h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:28px 32px;">
            <p style="margin:0 0 8px;font-size:15px;color:#F0F0F4;">
              Hi <strong>{user.full_name}</strong>,
            </p>
            <p style="margin:0 0 24px;font-size:14px;color:#9898B0;line-height:1.6;">
              An admin has created an account for you on the Media Production Platform.
              Click the button below to verify your email and activate your account.
            </p>

            <!-- CTA button -->
            <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr>
                <td style="border-radius:10px;background:#C9A84C;">
                  <a href="{verify_url}"
                     style="display:inline-block;padding:13px 28px;font-size:14px;
                            font-weight:700;color:#07070A;text-decoration:none;">
                    Verify Email Address
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 8px;font-size:12px;color:#525270;">
              Link expires in <strong>72 hours</strong>.
              If you didn't expect this, you can ignore this email.
            </p>
            <p style="margin:0;font-size:11px;color:#363648;word-break:break-all;">
              {verify_url}
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""

    send_mail(
        subject=subject,
        message=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        html_message=html_body,
        fail_silently=False,
    )
