import { eq, sql } from 'drizzle-orm';
import { emailCodes, sessions, users } from '../src/database/schema.js';
import { UsersRepository } from '../src/users/users.repository.js';
import { startApp, type TestApp } from './support/app.js';

const PASSWORD = 'nile-river-49-sunset';

describe('Accounts (e2e)', () => {
  let t: TestApp;
  let n = 0;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t?.stop());

  const person = (extra: object = {}) => ({
    name: 'Amal Osman',
    email: `person${++n}@example.com`,
    password: PASSWORD,
    role: 'student',
    ...extra,
  });
  async function signedUp(extra: object = {}) {
    const body = person(extra);
    const browser = t.browser();
    const response = await browser.post('/auth/sign-up', body);
    expect(response.status).toBe(201);
    return { browser, body, user: response.body.user };
  }
  const allowResend = async (id: string) => {
    for (const key of await t.redis.keys(`limits:verify-*:${id}`))
      await t.redis.del(key);
  };

  describe('sign-up and verification', () => {
    it('signs up, verifies with the code and sees the chosen role on another device', async () => {
      const { browser, body, user } = await signedUp({ role: 'teacher' });
      expect(user).toMatchObject({
        email: body.email,
        role: 'teacher',
        emailVerified: false,
        locale: 'ar',
      });
      expect(JSON.stringify(user)).not.toContain('asswordHash');

      const mail = await t.email(body.email, /رمز/);
      const verified = await browser.post('/auth/email/verify-code', {
        code: mail.code,
      });
      expect(verified.status).toBe(200);
      expect(verified.body.user.emailVerified).toBe(true);

      const other = t.browser();
      const signIn = await other.post('/auth/sign-in', {
        email: body.email.toUpperCase(),
        password: PASSWORD,
      });
      expect(signIn.status).toBe(200);
      expect(signIn.body).toMatchObject({
        secondStepRequired: false,
        user: { role: 'teacher', emailVerified: true },
      });
      expect((await other.get('/me')).body.user.role).toBe('teacher');
    });

    it('verifies with the link on a device that is not signed in, once', async () => {
      const { browser, body } = await signedUp({ locale: 'en' });
      const mail = await t.email(body.email, /verification code/);
      expect(mail.url).toMatch(
        /^http:\/\/localhost:3000\/en\/verify-email#token=/,
      );

      const other = t.browser();
      expect(
        (await other.post('/auth/email/verify-link', { token: mail.token }))
          .status,
      ).toBe(204);
      expect((await other.get('/me')).status).toBe(401);
      expect((await browser.get('/me')).body.user.emailVerified).toBe(true);
      const again = await other.post('/auth/email/verify-link', {
        token: mail.token,
      });
      expect([again.status, again.body.errorCode]).toEqual([
        400,
        'invalid_link',
      ]);
      // The code from the same email is spent too.
      expect(
        (await browser.post('/auth/email/verify-code', { code: mail.code }))
          .status,
      ).toBe(400);
    });

    it('accepts Arabic digits', async () => {
      const { browser, body } = await signedUp();
      const { code } = await t.email(body.email, /رمز/);
      const arabic = code.replace(/\d/g, (digit) =>
        String.fromCharCode(0x660 + Number(digit)),
      );
      expect(
        (await browser.post('/auth/email/verify-code', { code: arabic }))
          .status,
      ).toBe(200);
    });

    it('refuses the right code after 5 wrong ones, also when sent at once', async () => {
      const { browser, body } = await signedUp();
      const { code } = await t.email(body.email, /رمز/);
      const wrong = code === '000000' ? '111111' : '000000';
      const answers = await Promise.all(
        Array.from({ length: 5 }, () =>
          browser.post('/auth/email/verify-code', { code: wrong }),
        ),
      );
      expect(answers.map((a) => a.body.details.attemptsLeft).sort()).toEqual([
        0, 1, 2, 3, 4,
      ]);
      expect(
        (await browser.post('/auth/email/verify-code', { code })).body
          .errorCode,
      ).toBe('invalid_code');
    });

    it('refuses an expired code', async () => {
      const { browser, body, user } = await signedUp();
      const { code } = await t.email(body.email, /رمز/);
      await t.db
        .update(emailCodes)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(emailCodes.userId, user.id));
      expect(
        (await browser.post('/auth/email/verify-code', { code })).status,
      ).toBe(400);
    });

    it('sends again after a minute, and the earlier code and link stop working', async () => {
      const { browser, body, user } = await signedUp();
      const first = await t.email(body.email, /رمز/);
      const early = await browser.post('/auth/email/resend');
      expect([early.status, early.body.errorCode]).toEqual([
        429,
        'too_many_attempts',
      ]);
      expect(early.body.details.retryAfter).toBeGreaterThan(0);

      await allowResend(user.id);
      t.clearMail();
      expect((await browser.post('/auth/email/resend')).status).toBe(202);
      const second = await t.email(body.email, /رمز/);
      expect(
        (await browser.post('/auth/email/verify-link', { token: first.token }))
          .status,
      ).toBe(400);
      if (first.code !== second.code) {
        expect(
          (await browser.post('/auth/email/verify-code', { code: first.code }))
            .status,
        ).toBe(400);
      }
      expect(
        (await browser.post('/auth/email/verify-code', { code: second.code }))
          .status,
      ).toBe(200);
      expect((await browser.post('/auth/email/resend')).body.errorCode).toBe(
        'already_verified',
      );
    });

    it('allows one account per email, whatever the capitals, also at the same moment', async () => {
      const body = person({ email: 'Same.Person@Example.com' });
      const answers = await Promise.all(
        [1, 2, 3].map(() => t.browser().post('/auth/sign-up', body)),
      );
      expect(answers.map((a) => a.status).sort()).toEqual([201, 409, 409]);
      expect(answers.find((a) => a.status === 409)?.body.errorCode).toBe(
        'email_taken',
      );
    });

    it.each([
      ['an admin role', { role: 'admin' }],
      ['a bad email', { email: 'nope' }],
      ['no name', { name: '  ' }],
    ])('refuses %s', async (_, extra) => {
      expect(
        (await t.browser().post('/auth/sign-up', person(extra))).status,
      ).toBe(400);
    });

    it.each([
      ['short', 'abc123', 'too_short'],
      ['common', '1234567890', 'too_common'],
      ['repeated', 'abababababab', 'too_common'],
      ['personal', 'AmalOsman1', 'personal'],
    ])('refuses a %s password and says why', async (_, password, reason) => {
      const response = await t
        .browser()
        .post('/auth/sign-up', person({ password }));
      expect([
        response.status,
        response.body.errorCode,
        response.body.details?.reason,
      ]).toEqual([400, 'weak_password', reason]);
    });

    it('never stores the code, link or password as they are', async () => {
      const { body, user } = await signedUp();
      const mail = await t.email(body.email, /رمز/);
      const dump = await t.db.execute<{ all: string }>(sql`
        select (select json_agg(u)::text from users u where id = ${user.id}) ||
               (select json_agg(c)::text from email_codes c where user_id = ${user.id}) ||
               (select json_agg(e)::text from email_tokens e where user_id = ${user.id}) as all`);
      const text = JSON.stringify(dump);
      expect(text).toContain(body.email);
      expect(text).not.toMatch(new RegExp(`\\b${mail.code}\\b`));
      expect(text).not.toContain(mail.token);
      expect(text).not.toContain(PASSWORD);
    });
  });

  describe('signing in', () => {
    it('answers a wrong password and an unknown email the same way', async () => {
      const { body } = await signedUp();
      const wrong = await t
        .browser()
        .post('/auth/sign-in', {
          email: body.email,
          password: 'not-the-password',
        });
      const unknown = await t
        .browser()
        .post('/auth/sign-in', {
          email: 'nobody@example.com',
          password: 'not-the-password',
        });
      expect(wrong.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('waits after 5 wrong passwords, only for that address', async () => {
      const { body } = await signedUp();
      const guesser = t.browser();
      guesser.ip = '203.0.113.50';
      const answers = await Promise.all(
        Array.from({ length: 8 }, () =>
          guesser.post('/auth/sign-in', {
            email: body.email,
            password: 'wrong-guess-1',
          }),
        ),
      );
      expect(answers.filter((a) => a.status === 401)).toHaveLength(5);
      const waiting = await guesser.post('/auth/sign-in', {
        email: body.email,
        password: PASSWORD,
      });
      expect(waiting.status).toBe(429);
      expect(waiting.body.details.retryAfter).toBeLessThanOrEqual(60);

      const owner = t.browser();
      owner.ip = '198.51.100.7';
      expect(
        (
          await owner.post('/auth/sign-in', {
            email: body.email,
            password: PASSWORD,
          })
        ).status,
      ).toBe(200);
    });

    it('counts only wrong passwords against a shared address', async () => {
      const { body } = await signedUp();
      const school = t.browser();
      school.ip = '192.0.2.10';
      await school.post('/auth/sign-in', {
        email: body.email,
        password: 'wrong-guess-1',
      });
      for (let i = 0; i < 3; i++) {
        const signIn = await school.post('/auth/sign-in', {
          email: body.email,
          password: PASSWORD,
        });
        expect(signIn.status).toBe(200);
      }
      expect(await t.redis.get('limits:sign-in:192.0.2.10')).toBe('1');
    });

    it('refuses a suspended account and ends its sessions at once', async () => {
      const { browser, body, user } = await signedUp();
      await t.db
        .update(users)
        .set({ suspendedAt: new Date() })
        .where(eq(users.id, user.id));
      expect((await browser.get('/me')).status).toBe(401);
      const signIn = await t
        .browser()
        .post('/auth/sign-in', { email: body.email, password: PASSWORD });
      expect([signIn.status, signIn.body.errorCode]).toEqual([
        403,
        'account_suspended',
      ]);
    });

    it('signs out', async () => {
      const { browser } = await signedUp();
      expect((await browser.post('/auth/sign-out')).status).toBe(204);
      expect((await browser.get('/me')).status).toBe(401);
    });

    it('ignores the cookie when another website sends the request', async () => {
      const { browser } = await signedUp();
      browser.origin = 'https://evil.example';
      expect(
        (await browser.send('patch', '/me', { name: 'Hacked' })).status,
      ).toBeGreaterThanOrEqual(401);
      browser.origin = 'http://localhost:3000';
      expect((await browser.get('/me')).body.user.name).toBe('Amal Osman');
    });

    it('ends after 30 days without use', async () => {
      const { browser, user } = await signedUp();
      await t.db
        .update(sessions)
        .set({ lastActiveAt: new Date(Date.now() - 31 * 86_400_000) })
        .where(eq(sessions.userId, user.id));
      expect((await browser.get('/me')).status).toBe(401);
    });
  });

  describe('forgotten password', () => {
    it('sets a new password once and signs out every device', async () => {
      const { browser, body } = await signedUp();
      expect(
        (await t.browser().post('/auth/password/forgot', { email: body.email }))
          .status,
      ).toBe(202);
      const { token, url } = await t.email(body.email, /كلمة مرور جديدة/);
      expect(url).toContain('/ar/reset-password#token=');

      const weak = await t
        .browser()
        .post('/auth/password/reset', { token, password: 'short' });
      expect(weak.body.errorCode).toBe('weak_password');
      const password = 'blue-mountain-71-road';
      expect(
        (await t.browser().post('/auth/password/reset', { token, password }))
          .status,
      ).toBe(204);
      expect((await browser.get('/me')).status).toBe(401);
      expect(
        (await t.browser().post('/auth/password/reset', { token, password }))
          .body.errorCode,
      ).toBe('invalid_link');
      expect(
        (
          await t
            .browser()
            .post('/auth/sign-in', { email: body.email, password: PASSWORD })
        ).status,
      ).toBe(401);
      const signIn = await t
        .browser()
        .post('/auth/sign-in', { email: body.email, password });
      expect(signIn.body.user.emailVerified).toBe(true); // the link proved the address
      await t.email(body.email, /تم تغيير كلمة/);
    });

    it('answers the same for an unknown email', async () => {
      const response = await t
        .browser()
        .post('/auth/password/forgot', { email: 'ghost@example.com' });
      expect([response.status, response.text]).toEqual([202, '']);
    });
  });

  describe('my account', () => {
    it('changes name, language and profile-view sharing', async () => {
      const { browser } = await signedUp();
      const response = await browser.send('patch', '/me', {
        name: '  أمل   عثمان ',
        locale: 'en',
        shareProfileViews: false,
      });
      expect(response.body.user).toMatchObject({
        name: 'أمل عثمان',
        locale: 'en',
        shareProfileViews: false,
      });
      expect(
        (await browser.send('patch', '/me', { role: 'admin' })).status,
      ).toBe(400);
    });

    it('changes the password and signs out other devices only', async () => {
      const { browser, body } = await signedUp();
      const other = t.browser();
      await other.post('/auth/sign-in', {
        email: body.email,
        password: PASSWORD,
      });
      const change = (currentPassword: string) =>
        browser.send('put', '/me/password', {
          currentPassword,
          newPassword: 'desert-wind-88-palm',
        });
      expect((await change('wrong-password')).body.errorCode).toBe(
        'wrong_password',
      );
      expect((await change(PASSWORD)).status).toBe(204);
      expect((await browser.get('/me')).status).toBe(200);
      expect((await other.get('/me')).status).toBe(401);
    });

    it('keeps the old email until the new one is verified, and tells the old one', async () => {
      const { browser, body, user } = await signedUp();
      await browser.post('/auth/email/verify-code', {
        code: (await t.email(body.email, /رمز/)).code,
      });
      await allowResend(user.id);
      const email = `new-${body.email}`;
      const change = await browser.send('put', '/me/email', {
        email,
        password: PASSWORD,
      });
      expect(change.body.user).toMatchObject({
        email: body.email,
        pendingEmail: email,
      });
      await t.email(body.email, /تغيير بريدك/);

      const { code } = await t.email(email, /رمز/);
      const verified = await browser.post('/auth/email/verify-code', { code });
      expect(verified.body.user).toMatchObject({
        email,
        pendingEmail: null,
        emailVerified: true,
      });
      expect(
        (
          await t
            .browser()
            .post('/auth/sign-in', { email: body.email, password: PASSWORD })
        ).status,
      ).toBe(401);
      expect(
        (await t.browser().post('/auth/sign-in', { email, password: PASSWORD }))
          .status,
      ).toBe(200);
    });

    it("lists devices and signs one out, but never someone else's", async () => {
      const { browser, body } = await signedUp();
      const other = t.browser();
      await other.post('/auth/sign-in', {
        email: body.email,
        password: PASSWORD,
      });
      const { items } = (await browser.get('/me/devices')).body;
      expect(items).toHaveLength(2);
      const target = items.find((item: { current: boolean }) => !item.current);

      const stranger = (await signedUp()).browser;
      expect(
        (await stranger.send('delete', `/me/devices/${target.id}`)).status,
      ).toBe(404);
      expect((await other.get('/me')).status).toBe(200);
      expect(
        (await browser.send('delete', `/me/devices/${target.id}`)).status,
      ).toBe(204);
      expect((await other.get('/me')).status).toBe(401);
    });
  });

  it('deletes accounts that never verified, and only those', async () => {
    const [old, fresh, verified] = [
      await signedUp(),
      await signedUp(),
      await signedUp(),
    ];
    const longAgo = new Date(Date.now() - 31 * 86_400_000);
    await t.db
      .update(users)
      .set({ createdAt: longAgo })
      .where(eq(users.id, old.user.id));
    await t.db
      .update(users)
      .set({ createdAt: longAgo, emailVerified: true })
      .where(eq(users.id, verified.user.id));
    const deleted = await t.app
      .get(UsersRepository)
      .deleteUnverifiedBefore(new Date(Date.now() - 30 * 86_400_000));
    expect(deleted).toBe(1);
    expect((await old.browser.get('/me')).status).toBe(401);
    expect((await fresh.browser.get('/me')).status).toBe(200);
    expect((await verified.browser.get('/me')).status).toBe(200);
  });
});
