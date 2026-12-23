# 0010. Login and account security

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
[ADR 0006](0006-email-password-sign-up.md) chose email and password with a code or link, and left the limits, sessions and admin accounts to this decision. Full rules: [Accounts, login and security](../architecture/accounts-and-security.md).

## Decision
- Use the official `@nestjs/authentication` and `@nestjs/authorization` packages.
- **Website:** sessions kept in the database, with a protected cookie. **Mobile app, later:** short access tokens and refresh tokens. Both use the same API and accounts.
- Verification code valid for 15 minutes, link for 24 hours, password reset link for 1 hour.
- Passwords of at least 10 characters, checked against a list of common ones, with no symbol rules.
- Admins are invited, never self-registered, and must use two-step login.
- Email over SMTP, so the provider can change. Resend is recommended; Mailpit is used in development.

## Alternatives
- **Bearer tokens on the website too** (the earlier plan in the API conventions): a lost reply on a weak connection can sign the student out, and scripts on the page could read the tokens.
- **A hosted login service:** less to build, but one more provider that must work in Sudan and one more monthly cost.
- **15-character passwords for everyone,** as NIST advises: safer, but hard on phones. Kept for admins.

## Consequences
- The API accepts two kinds of sign-in, and both need tests.
- The website and API must share a parent domain.
- Redis and the background worker are needed from E01, for attempt limits and email.
- The mobile app must handle lost refresh replies before it launches.
