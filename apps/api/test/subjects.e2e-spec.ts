import { eq, like } from 'drizzle-orm';
import { InvitationsService } from '../src/admin/invitations.service.js';
import { adminAudit, users } from '../src/database/schema.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import { authenticatorCode } from './support/authenticator.js';

interface Row {
  id: string;
  name: { ar: string; en: string };
  hidden?: boolean;
  teachers?: number;
}

describe('Subjects managed by admins (e2e)', () => {
  let t: TestApp;
  let admin: Browser;
  let teacher: Browser;

  beforeAll(async () => {
    t = await startApp();
    const link = await t.app
      .get(InvitationsService, { strict: false })
      .inviteFirst('boss@example.com', 'en');
    admin = t.browser();
    await admin.post('/admin/invitations/accept', {
      token: decodeURIComponent(link.split('#token=')[1]),
      name: 'Huda',
      password: 'khartoum-bridge-evening-52',
    });
    // Before two-step login the page stays closed.
    expect((await admin.get('/admin/subjects')).body.errorCode).toBe(
      'mfa_required',
    );
    const { secret } = (await admin.post('/auth/second-step/setup')).body;
    await admin.post('/auth/second-step/confirm', {
      code: authenticatorCode(secret),
    });

    teacher = t.browser();
    await teacher.post('/auth/sign-up', {
      name: 'Amal',
      email: 'amal@example.com',
      password: 'a calm river at night',
      role: 'teacher',
    });
    await t.db
      .update(users)
      .set({ emailVerified: true })
      .where(eq(users.email, 'amal@example.com'));
  });
  afterAll(() => t?.stop());

  const all = async () =>
    (await admin.get('/admin/subjects')).body.items as Row[];
  const offered = async () =>
    ((await t.browser().get('/subjects')).body.items as Row[]).map(
      ({ id }) => id,
    );
  const pick = (subjects: string[]) =>
    teacher.send('patch', '/me/teacher-profile', { subjects });

  it('adds a subject that teachers can pick at once, and renames it', async () => {
    const made = await admin.post('/admin/subjects', {
      name: { ar: ' العلوم  الهندسية ', en: 'Engineering Science' },
    });
    expect(made.status).toBe(201);
    expect(made.body).toEqual({
      id: 'engineering-science',
      name: { ar: 'العلوم الهندسية', en: 'Engineering Science' },
    });
    expect((await offered()).at(-1)).toBe('engineering-science');
    expect((await pick(['engineering-science'])).status).toBe(200);

    const renamed = await admin.send(
      'patch',
      '/admin/subjects/engineering-science',
      { name: { ar: 'الهندسة', en: 'Engineering' } },
    );
    expect(renamed.body).toMatchObject({
      id: 'engineering-science',
      name: { en: 'Engineering' },
    });
    expect((await teacher.get('/me/teacher-profile')).body.subjects).toEqual([
      renamed.body,
    ]);
  });

  it('refuses used names, and never reuses an id', async () => {
    for (const name of [
      { ar: 'جديد', en: 'physics' },
      { ar: 'الفيزياء', en: 'New' },
    ]) {
      const { status, body } = await admin.post('/admin/subjects', { name });
      expect([status, body.errorCode]).toEqual([409, 'subject_exists']);
    }
    expect(
      (await admin.post('/admin/subjects', { name: { ar: 'x', en: '' } }))
        .status,
    ).toBe(400);
    const again = await admin.post('/admin/subjects', {
      name: { ar: 'هندسة أخرى', en: 'Engineering Science' },
    });
    expect(again.body.id).toMatch(/^engineering-science-[a-z0-9]+$/);
  });

  it('hides a subject without taking it from its teachers', async () => {
    await pick(['physics', 'maths']);
    expect(
      (await admin.send('patch', '/admin/subjects/physics', { hidden: true }))
        .status,
    ).toBe(200);
    expect(await offered()).not.toContain('physics');
    expect((await all()).find(({ id }) => id === 'physics')).toMatchObject({
      hidden: true,
      teachers: 1,
      courses: 0,
    });

    // Kept by those who have it, refused to everybody else.
    expect((await pick(['physics', 'chemistry'])).status).toBe(200);
    expect((await pick(['chemistry'])).status).toBe(200);
    expect((await pick(['physics'])).status).toBe(400);

    await admin.send('patch', '/admin/subjects/physics', { hidden: false });
    expect((await pick(['physics'])).status).toBe(200);
  });

  it('deletes only subjects that no teacher has', async () => {
    const used = await admin.send('delete', '/admin/subjects/physics');
    expect([used.status, used.body.errorCode]).toEqual([409, 'subject_in_use']);
    expect((await admin.send('delete', '/admin/subjects/history')).status).toBe(
      204,
    );
    expect(await offered()).not.toContain('history');
    expect((await admin.send('delete', '/admin/subjects/history')).status).toBe(
      404,
    );
    expect(
      (await admin.send('patch', '/admin/subjects/history', { hidden: true }))
        .status,
    ).toBe(404);
  });

  it('changes the order, only for the whole list', async () => {
    const ids = (await all()).map(({ id }) => id).reverse();
    expect(
      (await admin.send('put', '/admin/subjects/order', { ids })).status,
    ).toBe(204);
    expect(await offered()).toEqual(ids);
    for (const wrong of [
      ids.slice(1),
      [...ids.slice(1), ids[1]],
      [...ids, 'magic'],
    ])
      expect(
        (await admin.send('put', '/admin/subjects/order', { ids: wrong }))
          .status,
      ).toBe(400);
    expect(await offered()).toEqual(ids);
  });

  it('is only for admins, and records who changed what', async () => {
    const name = { ar: 'سحر', en: 'Magic' };
    for (const browser of [teacher, t.browser()])
      for (const answer of [
        await browser.get('/admin/subjects'),
        await browser.post('/admin/subjects', { name }),
        await browser.send('patch', '/admin/subjects/maths', { hidden: true }),
        await browser.send('put', '/admin/subjects/order', { ids: [] }),
        await browser.send('delete', '/admin/subjects/geography'),
      ])
        // A teacher may be asked for the second step first; either way the door is closed.
        expect([401, 403]).toContain(answer.status);
    expect(await offered()).toContain('geography');
    const records = await t.db
      .select()
      .from(adminAudit)
      .where(like(adminAudit.action, 'subject.%'));
    expect(new Set(records.map(({ action }) => action))).toEqual(
      new Set([
        'subject.created',
        'subject.updated',
        'subject.deleted',
        'subject.reordered',
      ]),
    );
  });
});
