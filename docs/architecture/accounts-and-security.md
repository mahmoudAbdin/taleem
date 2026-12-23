# Accounts, login and security

- **Date:** 2026-12-23
- **Status:** Approved ([ADR 0010](../decisions/0010-login-and-account-security.md)). Values marked † are defaults the founder may still change
- **Covers:** E01 Accounts, and PRD OQ-5 (email provider, code and link expiry)

## 1. Sign-up and email verification

1. The person picks **student or teacher** and enters name, email and password.
2. They are signed in at once, with an unverified account.
3. One email arrives with **both** a 6-digit code and a link. Either one verifies the account.

| Rule | Value |
|---|---|
| Code works for | 15 minutes † |
| Link works for | 24 hours, once |
| Wrong codes allowed | 5, then a new code is needed |
| Send again | After 60 seconds; at most 5 an hour and 10 a day |
| New code or link | Cancels the earlier ones |
| Never verified | Account deleted after 30 days † |

- The link opens a page with a "Verify my email" button. Opening the page alone does nothing, because some email services open links automatically. It works on any device and does not sign that device in.
- Codes are stored only in a keyed-hash form, never as plain numbers, and never appear in logs.

**Before verifying**, a person can browse, watch free lessons and fill in their profile. They **cannot** subscribe, upload lessons or send a teacher profile for approval.

If the email already has an account, sign-up says so and offers login or password reset. This lets someone check whether an address is registered. We accept that because a clear message helps students more; login and password reset never reveal it.

## 2. Passwords

| Rule | Value |
|---|---|
| Shortest | 10 characters † (admins: 15) |
| Longest | 128 characters |
| Required symbols, capitals or numbers | None |
| Forced regular changes | None |
| Refused | Common and leaked passwords from a list kept on our server, and the person's own name or email |
| Stored | Hashed with scrypt by `@nestjs/authentication`; nobody can read them |

US guidance (NIST) asks for 15 characters when a password is the only check. We chose 10 because long passwords are hard on a phone, and we add attempt limits and the refused list. NIST also advises against symbol rules and regular changes.

**Forgotten password:** a link by email, valid for 1 hour, once. Setting a new password signs out every device. The page always answers "If this email has an account, we sent a link".

## 3. Staying signed in

| | Students and teachers | Admins |
|---|---|---|
| Signed out when not used for | 30 days † | 30 minutes |
| Signed out in any case after | 90 days † | 12 hours |

- **Website:** the API keeps the session in the database, and the browser holds only a random ID in a protected cookie (`HttpOnly`, `Secure`, `SameSite=Lax`) that page scripts cannot read.
- **Mobile app, later:** a 15-minute access token and a refresh token, from the same API and accounts.
- **Why not tokens on the website too:** each refresh token works once, and using it twice signs the person out. On a weak connection the reply can be lost and the browser tries again, so students would be signed out for no reason. A cookie session has no such step. The mobile app must solve this before it launches.
- The account page lists signed-in devices, with "sign out" for each and "sign out everywhere".
- Suspending an account ends its sessions immediately.

The website and API must share one parent domain (for example `taleem.example` and `api.taleem.example`). The API accepts changes only from the website's own address.

## 4. Protection against guessing

- After 5 wrong passwords for an account from one address, wait 1 minute; the wait doubles up to 15 minutes. **An account is never locked for good**, so nobody can lock a student out on purpose.
- Limits per internet address are loose (100 wrong attempts in 15 minutes), because many mobile users can share one address.
- Limits are kept in Redis, so they hold across several API copies.
- Login answers the same way, in the same time, for an unknown email and a wrong password.

**Extra checks for sensitive actions:** changing the email, password or payout details asks for the password again and sends a notice to the email on the account. A new email address must be verified before it replaces the old one.

## 5. Admin accounts

Admins approve teachers, see ID documents and handle payouts, so **nobody can sign up as an admin**.

1. The first admin is created by a command run on the server.
2. An existing admin invites others by email. The invitation works once, for 48 hours.
3. Every admin must use **two-step login**: password plus a code from an authenticator app. They get 10 recovery codes to keep somewhere safe.
4. Admin actions are recorded: who, what and when. This includes every teacher decision and every opening of a teacher's ID document (E06, [ADR 0016](../decisions/0016-teacher-approval.md)), and every removal and restore of a course or lesson ([ADR 0017](../decisions/0017-content-removal.md)).

An account has one role. A teacher who also wants to study uses a second email address in v1.

## 6. Email

| | Amazon SES | **Resend (recommended)** |
|---|---|---|
| Price | $0.16 per 1,000 for new accounts (Essentials plan) | Free up to 3,000 a month and 100 a day, then $20 a month for 50,000 |
| 30,000 emails a month | About $5 | $20 |

Resend is recommended as the simpler start; the free plan's 100-a-day limit means moving to the paid plan before launch. Email goes out over standard SMTP, so changing provider is a settings change.

- **Development:** emails go to **Mailpit**, a local inbox in Docker. Nothing reaches real people.
- Emails are sent by the background worker, in the person's language (INV-5), and are tried again if sending fails.
- **Needed before E01 goes live:** a domain name with its email records (SPF, DKIM, DMARC), the provider account, and a delivery test to people in Sudan. Both providers are US companies, so the sanctions advice in the [media design](media-and-performance.md) must cover email too.

## 7. How it is built

Built on 2026-12-23, except bearer tokens (with the mobile app) and payout details (E05). Code: [`apps/api/src/auth`](../../apps/api/src/auth), `account`, `admin`, `users`, `limits`, `emails`, `maintenance`; screens in [`apps/web/src/app/[lang]`](../../apps/web/src/app).

- `@nestjs/authentication` provides password hashing, sessions, email links, password reset and two-step login. `@nestjs/authorization` provides role checks. Every API route is closed unless it is marked public.
- **We write ourselves:** the 6-digit verification code, admin invitations, the shorter admin sessions (the package has one limit for everyone), and the attempt limits (`@nestjs/throttler` did not support NestJS 12 yet).
- Sessions and one-time links are stored in PostgreSQL through Drizzle.
- Email links carry their token after `#`, which browsers never send to servers, so it stays out of logs.
- Emails wait in the queue encrypted, because they hold working codes and links. They leave out the person's name: anyone can type any text as a name with someone else's address.
- For now the email worker and the daily clean-up run **inside the API**. They move to the separate worker when video processing needs one (E03).
- The website loads a fresh page when someone signs in, up or out, so nothing of one person stays for the next on a shared phone.
- Secrets come from environment settings, never git.

## 8. Still open

| Point | Who | Needed by |
|---|---|---|
| **Students under 18:** many Sudan Certificate students are minors. Is a parent's consent needed, and what may we store? | Founder, with the same legal advice | Before launch |
| Choose the email provider and domain name | Founder | Before E01 goes live |
| Admin screens to suspend an account (the rule already works in the API's data) | Built in E06 | E06 |
| New recovery codes, or a new authenticator app, for an admin who lost both. Until then, another admin or the server owner must help | Build in E06 | Before the second admin joins |
| Limit on devices playing at once. Not built in E04: it only matters for paid lessons | Founder | E05 |

## Sources

Read on 23 December 2026: [NestJS authentication](https://docs.nestjs.com/security/authentication.md), [NIST password rules](https://pages.nist.gov/800-63-4/sp800-63b.html), [Amazon SES pricing](https://aws.amazon.com/ses/pricing/), [Resend pricing](https://resend.com/pricing).
