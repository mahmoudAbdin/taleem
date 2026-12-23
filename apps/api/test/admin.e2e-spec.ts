import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { InvitationsService } from '../src/admin/invitations.service.js';
import { adminAudit, sessions } from '../src/database/schema.js';
import { startApp, type TestApp } from './support/app.js';

const PASSWORD = 'khartoum-bridge-evening-52';

/** What an authenticator app shows (RFC 6238). `ahead` moves to later codes: each works once. */
function authenticatorCode(secret: string, ahead = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/=+$/, '')]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const mac = createHmac('sha1', key).update(counter).digest();
  const offset = mac[19] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    '0',
  );
}

describe('Admins (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t?.stop());

  const tokenOf = (link: string) =>
    decodeURIComponent(link.split('#token=')[1]);

  it('invites the first admin, requires two-step login, then lets them invite others', async () => {
    const invitations = t.app.get(InvitationsService, { strict: false });
    const token = tokenOf(
      await invitations.inviteFirst('boss@example.com', 'en'),
    );
    const browser = t.browser();

    const short = await browser.post('/admin/invitations/accept', {
      token,
      name: 'Huda',
      password: 'fourteen-chars',
    });
    expect(short.body.details.reason).toBe('too_short');
    const joined = await browser.post('/admin/invitations/accept', {
      token,
      name: 'Huda',
      password: PASSWORD,
    });
    expect(joined.status).toBe(201);
    expect(joined.body.user).toMatchObject({
      role: 'admin',
      emailVerified: true,
    });
    expect(
      (
        await t
          .browser()
          .post('/admin/invitations/accept', {
            token,
            name: 'X Y',
            password: PASSWORD,
          })
      ).body.errorCode,
    ).toBe('invalid_link');
    await expect(
      invitations.inviteFirst('second@example.com', 'en'),
    ).rejects.toThrow(/already an admin/);

    // Without two-step login, admin pages stay closed.
    expect(
      (await browser.post('/admin/invitations', { email: 'new@example.com' }))
        .status,
    ).toBeGreaterThanOrEqual(401);

    const { secret, uri } = (await browser.post('/auth/second-step/setup'))
      .body;
    expect(uri).toMatch(/^otpauth:\/\/totp\/Taleem/);
    const confirmed = await browser.post('/auth/second-step/confirm', {
      code: authenticatorCode(secret),
    });
    expect(confirmed.body.recoveryCodes).toHaveLength(10);

    const invited = await browser.post('/admin/invitations', {
      email: 'new@example.com',
      locale: 'en',
    });
    expect(invited.status).toBe(201);
    expect((await browser.get('/admin/invitations')).body.items[0].email).toBe(
      'new@example.com',
    );
    const mail = await t.email('new@example.com', /Invitation/);
    expect(mail.url).toContain('/en/admin/join#token=');
    expect(await t.db.select().from(adminAudit)).toHaveLength(3);

    // Next sign-in: the password alone is not enough.
    const other = t.browser();
    const first = await other.post('/auth/sign-in', {
      email: 'boss@example.com',
      password: PASSWORD,
    });
    expect(first.body).toEqual({ secondStepRequired: true, user: null });
    expect((await other.get('/me')).status).toBe(401);
    expect(
      (await other.post('/auth/second-step/verify', { code: '000000' })).status,
    ).toBe(400);
    const second = await other.post('/auth/second-step/verify', {
      code: authenticatorCode(secret, 1),
    });
    expect([second.status, second.body.user?.role]).toEqual([200, 'admin']);
    expect((await other.get('/admin/invitations')).status).toBe(200);

    // A recovery code works once.
    const recoveryCode = confirmed.body.recoveryCodes[0];
    for (const status of [200, 400]) {
      const lost = t.browser();
      await lost.post('/auth/sign-in', {
        email: 'boss@example.com',
        password: PASSWORD,
      });
      expect(
        (await lost.post('/auth/second-step/verify', { recoveryCode })).status,
      ).toBe(status);
    }

    // Admin sessions end after 30 minutes without use, also after the second step renewed them.
    await t.db
      .update(sessions)
      .set({ lastActiveAt: new Date(Date.now() - 31 * 60_000) })
      .where(eq(sessions.userId, joined.body.user.id));
    expect((await other.get('/me')).status).toBe(401);
    expect((await browser.get('/me')).status).toBe(401);
  });

  it('keeps students and visitors out', async () => {
    const student = t.browser();
    await student.post('/auth/sign-up', {
      name: 'Omar Ali',
      email: 'omar@example.com',
      password: 'river-boat-sunrise-9',
      role: 'student',
    });
    expect(
      (await student.get('/admin/invitations')).status,
    ).toBeGreaterThanOrEqual(401);
    expect((await student.post('/auth/second-step/setup')).status).toBe(403);
    expect((await t.browser().get('/admin/invitations')).status).toBe(401);
  });
});
