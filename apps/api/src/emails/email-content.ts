import { html } from '@nestjs/mail';

export type Locale = 'ar' | 'en';

export type Email =
  | { kind: 'verify'; code: string; url: string }
  | { kind: 'reset'; url: string }
  | { kind: 'password-changed' }
  | { kind: 'email-change'; newEmail: string }
  | { kind: 'admin-invitation'; url: string }
  | { kind: 'teacher-approved'; url: string }
  // The reason is written by an admin. Never the ID document or anything from it.
  | { kind: 'teacher-rejected'; reason: string; url: string };

interface Text {
  subject: string;
  lines: string[];
  code?: string;
  button?: { label: string; url: string };
  footer: string;
}

// People's names are left out on purpose: anyone can type any text as a name and any address at
// sign-up, and Taleem must not deliver it for them.
const text: Record<Locale, (email: Email) => Text> = {
  ar: (email) => {
    switch (email.kind) {
      case 'verify':
        return {
          subject: `رمز تأكيد بريدك في تعليم: ${email.code}`,
          lines: [
            'لتأكيد بريدك الإلكتروني، اكتب هذا الرمز في تعليم. الرمز صالح لمدة 15 دقيقة.',
          ],
          code: email.code,
          button: {
            label: 'أو أكّد بهذا الرابط (صالح 24 ساعة)',
            url: email.url,
          },
          footer: 'إذا لم تطلب هذه الرسالة، تجاهلها ولا تشارك الرمز مع أحد.',
        };
      case 'reset':
        return {
          subject: 'تعيين كلمة مرور جديدة في تعليم',
          lines: [
            'اضغط الزر لاختيار كلمة مرور جديدة. الرابط صالح لمدة ساعة ويعمل مرة واحدة.',
          ],
          button: { label: 'اختيار كلمة مرور جديدة', url: email.url },
          footer: 'إذا لم تطلب ذلك، تجاهل الرسالة وستبقى كلمة مرورك كما هي.',
        };
      case 'password-changed':
        return {
          subject: 'تم تغيير كلمة مرورك في تعليم',
          lines: [
            'تم تغيير كلمة مرور حسابك، وتم تسجيل الخروج من الأجهزة الأخرى.',
          ],
          footer:
            'إذا لم تفعل ذلك، استخدم «نسيت كلمة المرور» فورًا لاستعادة حسابك.',
        };
      case 'email-change':
        return {
          subject: 'طلب تغيير بريدك في تعليم',
          lines: [
            `طُلب تغيير بريد حسابك إلى ${email.newEmail}. لن يتغير حتى يتم تأكيد البريد الجديد.`,
          ],
          footer: 'إذا لم تفعل ذلك، غيّر كلمة مرورك فورًا.',
        };
      case 'admin-invitation':
        return {
          subject: 'دعوة للانضمام إلى إدارة تعليم',
          lines: [
            'تمت دعوتك لتكون مشرفًا في تعليم. الدعوة صالحة لمدة 48 ساعة وتعمل مرة واحدة.',
          ],
          button: { label: 'قبول الدعوة', url: email.url },
          footer: 'إذا لم تكن تتوقع هذه الدعوة، تجاهل الرسالة.',
        };
      case 'teacher-approved':
        return {
          subject: 'تمت الموافقة على صفحتك في تعليم',
          lines: [
            'راجع فريق تعليم صفحتك ووافق عليها. يستطيع الطلاب الآن أن يجدوك ويروا دوراتك المنشورة.',
          ],
          button: { label: 'افتح صفحتي', url: email.url },
          footer:
            'دوراتك لم تتغير: ما كان منشورًا يظهر الآن، والمسودات تبقى لك وحدك.',
        };
      case 'teacher-rejected':
        return {
          subject: 'لم تتم الموافقة على صفحتك في تعليم بعد',
          lines: [
            'راجع فريق تعليم صفحتك ولم يوافق عليها هذه المرة. السبب:',
            email.reason,
            'عدّل صفحتك ثم أرسلها مرة أخرى.',
          ],
          button: { label: 'تعديل صفحتي', url: email.url },
          footer: 'لا يرى الطلاب صفحتك حتى تتم الموافقة عليها.',
        };
    }
  },
  en: (email) => {
    switch (email.kind) {
      case 'verify':
        return {
          subject: `Your Taleem verification code: ${email.code}`,
          lines: [
            'To verify your email, enter this code in Taleem. It works for 15 minutes.',
          ],
          code: email.code,
          button: {
            label: 'Or verify with this link (24 hours)',
            url: email.url,
          },
          footer:
            "If you didn't ask for this, ignore it, and don't share the code with anyone.",
        };
      case 'reset':
        return {
          subject: 'Set a new Taleem password',
          lines: [
            'Press the button to choose a new password. The link works once, for one hour.',
          ],
          button: { label: 'Choose a new password', url: email.url },
          footer:
            "If you didn't ask for this, ignore it. Your password stays the same.",
        };
      case 'password-changed':
        return {
          subject: 'Your Taleem password was changed',
          lines: [
            'Your password was changed, and other devices were signed out.',
          ],
          footer:
            'If this wasn\'t you, use "Forgot password" now to get your account back.',
        };
      case 'email-change':
        return {
          subject: 'Request to change your Taleem email',
          lines: [
            `A change of your account email to ${email.newEmail} was requested. It changes once the new address is verified.`,
          ],
          footer: "If this wasn't you, change your password now.",
        };
      case 'admin-invitation':
        return {
          subject: 'Invitation to help run Taleem',
          lines: [
            'You were invited to be a Taleem admin. The invitation works once, for 48 hours.',
          ],
          button: { label: 'Accept the invitation', url: email.url },
          footer: "If you weren't expecting this, ignore it.",
        };
      case 'teacher-approved':
        return {
          subject: 'Your Taleem teacher page is approved',
          lines: [
            'The Taleem team reviewed your page and approved it. Students can now find you and see your published courses.',
          ],
          button: { label: 'Open my page', url: email.url },
          footer:
            'Your courses did not change: published ones appear now, and drafts stay yours alone.',
        };
      case 'teacher-rejected':
        return {
          subject: 'Your Taleem teacher page was not approved yet',
          lines: [
            'The Taleem team reviewed your page and did not approve it this time. The reason:',
            email.reason,
            'Change your page, then send it again.',
          ],
          button: { label: 'Edit my page', url: email.url },
          footer: 'Students cannot see your page until it is approved.',
        };
    }
  },
};

/** Colours from docs/branding/DESIGN.md, inline because mail apps ignore style sheets. */
export function renderEmail(email: Email, locale: Locale) {
  const { subject, lines, code, button, footer } = text[locale](email);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  return {
    subject,
    html: html`<!DOCTYPE html>
      <html lang="${locale}" dir="${dir}">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width" />
        </head>
        <body
          style="margin:0;background:#F2F6F2;color:#0B241D;font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif"
        >
          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
          >
            <tr>
              <td align="center" style="padding:24px 12px">
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  dir="${dir}"
                  style="max-width:480px;background:#FFFFFF"
                >
                  <tr>
                    <td
                      style="background:#0D3B2E;color:#FFFFFF;padding:16px 24px;font-size:22px;font-weight:700"
                    >
                      ${locale === 'ar' ? 'تعليم' : 'Taleem'}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:24px;font-size:17px;line-height:1.7">
                      ${lines.map((line) => html`<p style="margin:0 0 16px">${line}</p>`)}
                      ${code ? html`<p dir="ltr" style="margin:0 0 24px;text-align:center;font-size:34px;font-weight:700;letter-spacing:8px;color:#0D3B2E">${code}</p>` : ''}
                      ${button ? html`<p style="margin:0 0 24px"><a href="${button.url}" style="display:inline-block;background:#0D3B2E;color:#FFFFFF;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px">${button.label}</a></p>` : ''}
                      <p style="margin:0;font-size:14px;color:#466056">
                        ${footer}
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>`,
  };
}
