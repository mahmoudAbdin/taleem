import { readdir } from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import {
  adminAudit,
  courses,
  lessons,
  teacherProfiles,
} from '../src/database/schema.js';
import { MaintenanceProcessor } from '../src/maintenance/maintenance.module.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import {
  fakeIdDocument,
  join,
  joinAdmin,
  readyLesson,
  sendIdDocument,
  submitted,
} from './support/people.js';

let taleem: TestApp;
let admin: Browser;
beforeAll(async () => {
  taleem = await startApp();
  admin = await joinAdmin(taleem);
});
afterAll(() => taleem.stop());

type Someone = Awaited<ReturnType<typeof join>>;
const code = (body: unknown) => (body as { errorCode?: string }).errorCode;
const server = () => request(taleem.app.getHttpServer());
const open = (url: string) => {
  const { pathname, search } = new URL(url);
  return server()
    .get(pathname + search)
    .buffer(true)
    .parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
};
const files = async (area: string) =>
  (
    await readdir(`${taleem.files}/${area}`, {
      recursive: true,
      withFileTypes: true,
    }).catch(() => [])
  ).filter((entry) => entry.isFile());
const audit = (action: string) =>
  taleem.db.select().from(adminAudit).where(eq(adminAudit.action, action));
const profileOf = async (browser: Browser) =>
  (await browser.get('/me/teacher-profile')).body as {
    id: string;
    status: string;
    rejectionReason: string | null;
  };

/** A page sent for approval, with a published course that waits for it. */
async function waitingTeacher(name: string) {
  const teacher = await join(taleem, 'teacher', name);
  const id = await submitted(taleem, teacher);
  return { ...teacher, profileId: id };
}

describe('teacher approval by admins (CAP-8)', () => {
  let first: Someone & { profileId: string };
  let second: Someone & { profileId: string };

  it('lists waiting teachers, oldest first, without drafts', async () => {
    first = await waitingTeacher('الأولى');
    await join(taleem, 'teacher', 'مسودة'); // never sent
    second = await waitingTeacher('الثانية');
    const { status, body } = await admin.get('/admin/teachers?status=pending');
    expect(status).toBe(200);
    const { items, nextCursor } = body as {
      items: { id: string; name: string; email: string }[];
      nextCursor: string | null;
    };
    expect(items.map(({ name }) => name)).toEqual(['الأولى', 'الثانية']);
    expect(items[0].email).toContain('@example.com');
    expect(nextCursor).toBeNull();

    const page = (await admin.get('/admin/teachers?limit=1')).body as {
      items: { name: string }[];
      nextCursor: string;
    };
    expect(page.items.map(({ name }) => name)).toEqual(['الأولى']);
    const next = (
      await admin.get(
        `/admin/teachers?limit=1&cursor=${encodeURIComponent(page.nextCursor)}`,
      )
    ).body as { items: { name: string }[] };
    expect(next.items.map(({ name }) => name)).toEqual(['الثانية']);
    // A cursor that is not ours starts again from the beginning, never a server error.
    for (const cursor of ['2026-01-01T00:00:00.000Z_' + '-'.repeat(36), 'x_y'])
      expect(
        (
          await admin.get(
            `/admin/teachers?cursor=${encodeURIComponent(cursor)}`,
          )
        ).status,
      ).toBe(200);
  });

  it('shows the ID document by a 5-minute link, and records every view', async () => {
    const detail = await admin.get(`/admin/teachers/${first.profileId}`);
    expect(detail.body).toMatchObject({
      status: 'pending',
      idDocument: { contentType: 'image/png' },
      sampleLesson: { title: 'درس العينة', kind: 'audio' },
    });
    const text = JSON.stringify(detail.body);
    expect(text).not.toContain('documents/');
    expect(text).not.toContain('identity');

    const link = await admin.post(
      `/admin/teachers/${first.profileId}/id-document-link`,
    );
    expect(link.status).toBe(200);
    const { url, expiresAt } = link.body as { url: string; expiresAt: string };
    expect(Date.parse(expiresAt) - Date.now()).toBeLessThanOrEqual(300_000);
    const file = await open(url);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['cache-control']).toContain('no-store');
    expect(file.body).toEqual(await fakeIdDocument());
    expect(await audit('teacher.id-viewed')).toMatchObject([
      { details: { profileId: first.profileId } },
    ]);

    // An expired link is refused.
    const now = Date.now();
    const later = vi.spyOn(Date, 'now').mockReturnValue(now + 301_000);
    try {
      expect((await open(url)).status).toBe(403);
    } finally {
      later.mockRestore();
    }
    // A link can't be bent to open another file.
    const other = new URL(url);
    other.searchParams.set('key', 'documents/x/y');
    expect((await open(other.href)).status).toBe(403);

    // The sample plays for the admin, though its course is a draft.
    const sample = (detail.body as { sampleLesson: { id: string } })
      .sampleLesson;
    expect((await admin.post(`/lessons/${sample.id}/play`)).status).toBe(200);
  });

  it('approves: the teacher and their published courses appear in search (OKR-1, INV-10)', async () => {
    const [course] = await taleem.db
      .insert(courses)
      .values({
        profileId: first.profileId,
        subjectId: 'physics',
        title: 'الكهرباء',
        description: 'شرح كامل للكهرباء مع أمثلة من امتحانات الشهادة.',
        status: 'published',
        publishedAt: new Date(),
      })
      .returning();
    const visitor = taleem.browser();
    expect((await visitor.get(`/teachers/${first.profileId}`)).status).toBe(
      404,
    );
    expect((await visitor.get(`/courses/${course.id}`)).status).toBe(404);

    const done = await admin.post(`/admin/teachers/${first.profileId}/approve`);
    expect(done.body).toMatchObject({ status: 'approved' });
    expect((await visitor.get(`/teachers/${first.profileId}`)).status).toBe(
      200,
    );
    const found = (await visitor.get('/teachers?q=الأولى')).body as {
      items: { id: string }[];
    };
    expect(found.items.map(({ id }) => id)).toEqual([first.profileId]);
    expect((await visitor.get(`/courses/${course.id}`)).status).toBe(200);
    // INV-7, INV-12: approval publishes nothing. The sample's draft course stays a draft.
    const statuses = await taleem.db
      .select({ title: courses.title, status: courses.status })
      .from(courses)
      .where(eq(courses.profileId, first.profileId));
    expect(statuses).toContainEqual({ title: 'دروس تجريبية', status: 'draft' });

    const [row] = await taleem.db
      .select()
      .from(teacherProfiles)
      .where(eq(teacherProfiles.id, first.profileId));
    const [boss] = (await audit('teacher.approved')).map((r) => r.adminId);
    expect(row.reviewedBy).toBe(boss);
    expect(row.reviewedAt).toBeInstanceOf(Date);
    expect(await audit('teacher.approved')).toMatchObject([
      { details: { profileId: first.profileId } },
    ]);
    // INV-5: in the teacher's language, which is Arabic here.
    const email = await taleem.email(
      (await first.browser.get('/me')).body.user.email,
      /تمت الموافقة/,
    );
    expect(email.url).toContain('/ar/account/teacher-page');
    expect(email.html).not.toContain('documents/');

    // A second decision changes nothing.
    for (const again of [
      admin.post(`/admin/teachers/${first.profileId}/approve`),
      admin.post(`/admin/teachers/${first.profileId}/reject`, {
        reason: 'متأخر',
      }),
    ]) {
      const { status, body } = await again;
      expect([status, code(body)]).toEqual([409, 'not_pending']);
    }
    expect((await profileOf(first.browser)).status).toBe('approved');
  });

  it('rejects with a reason the teacher reads in the page and the email', async () => {
    const empty = await admin.post(
      `/admin/teachers/${second.profileId}/reject`,
      {
        reason: '   ',
      },
    );
    expect(empty.status).toBe(400);
    expect((await profileOf(second.browser)).status).toBe('pending');

    const reason = 'الصورة غير واضحة، أرسل صورة أوضح للهوية';
    const done = await admin.post(
      `/admin/teachers/${second.profileId}/reject`,
      {
        reason,
      },
    );
    expect(done.body).toMatchObject({
      status: 'rejected',
      rejectionReason: reason,
    });
    expect(await profileOf(second.browser)).toMatchObject({
      status: 'rejected',
      rejectionReason: reason,
    });
    expect(await audit('teacher.rejected')).toMatchObject([
      { details: { profileId: second.profileId, reason } },
    ]);
    const email = await taleem.email(
      (await second.browser.get('/me')).body.user.email,
      /لم تتم الموافقة/,
    );
    expect(email.html).toContain(reason);
    expect(email.url).toContain('/ar/account/teacher-page');
    expect(
      (await taleem.browser().get(`/teachers/${second.profileId}`)).status,
    ).toBe(404);
  });

  it('is only for admins with two-step login', async () => {
    const teacher = await join(taleem, 'teacher', 'فضولي');
    const student = await join(taleem, 'student', 'طالب');
    for (const { browser } of [teacher, student])
      for (const call of [
        () => browser.get('/admin/teachers'),
        () => browser.get(`/admin/teachers/${second.profileId}`),
        () =>
          browser.post(`/admin/teachers/${second.profileId}/id-document-link`),
        () => browser.post(`/admin/teachers/${second.profileId}/approve`),
      ])
        // A non-admin may be asked for the second step first; either way the door is closed.
        expect([401, 403]).toContain((await call()).status);
    expect((await taleem.browser().get('/admin/teachers')).status).toBe(401);

    // The password alone: the second step is still missing.
    const halfway = taleem.browser();
    await halfway.post('/auth/sign-in', {
      email: 'boss@example.com',
      password: 'khartoum-bridge-evening-52',
    });
    const refused = await halfway.post(
      `/admin/teachers/${second.profileId}/id-document-link`,
    );
    expect(code(refused.body)).toBe('mfa_required');
    expect(await audit('teacher.id-viewed')).toHaveLength(1);
  });
});

describe('ID documents and sample lessons (CAP-2)', () => {
  it('accepts JPG, PNG, HEIC and PDF by their bytes, and refuses the rest', async () => {
    const { browser } = await join(taleem, 'teacher', 'هوية');
    const { id } = await profileOf(browser);
    const tooLarge = await browser.post(
      '/me/teacher-profile/id-document/uploads',
      { contentType: 'image/jpeg', size: 12 * 1024 * 1024 },
    );
    expect([tooLarge.status, code(tooLarge.body)]).toEqual([
      400,
      'id_document_too_large',
    ]);
    const wrongType = await browser.post(
      '/me/teacher-profile/id-document/uploads',
      { contentType: 'application/zip', size: 100 },
    );
    expect([wrongType.status, code(wrongType.body)]).toEqual([
      400,
      'invalid_id_document',
    ]);

    // A ZIP file that says it is a JPG.
    const zip = Buffer.concat([
      Buffer.from('PK\u0003\u0004'),
      Buffer.alloc(200, 1),
    ]);
    const disguised = await sendIdDocument(taleem, browser, zip, 'image/jpeg');
    expect([disguised.status, code(disguised.body)]).toEqual([
      400,
      'invalid_id_document',
    ]);
    const incoming = async () =>
      (await files('identity')).filter((entry) =>
        entry.parentPath.includes('incoming'),
      );
    expect(await incoming()).toEqual([]);

    const pdf = Buffer.from(
      '%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF\n',
    );
    expect(
      (await sendIdDocument(taleem, browser, pdf, 'application/pdf')).body,
    ).toMatchObject({ idDocument: { contentType: 'application/pdf' } });
    // A photo from an iPhone: only the first bytes matter for the check.
    const heic = Buffer.concat([
      Buffer.from([0, 0, 0, 24]),
      Buffer.from('ftypheic\u0000\u0000\u0000\u0000mif1heic'),
      Buffer.alloc(100),
    ]);
    expect(
      (await sendIdDocument(taleem, browser, heic, 'image/heic')).body,
    ).toMatchObject({ idDocument: { contentType: 'image/heic' } });
    // A draft was never sent: admins can't open its document, and nothing is recorded.
    const viewed = (await audit('teacher.id-viewed')).length;
    expect(
      (await admin.post(`/admin/teachers/${id}/id-document-link`)).status,
    ).toBe(404);
    expect(await audit('teacher.id-viewed')).toHaveLength(viewed);
    // Replacing the document deletes the old file. The teacher never gets it back.
    const kept = (await files('identity')).filter((entry) =>
      entry.parentPath.includes(id),
    );
    expect(kept).toHaveLength(1);
    expect(await incoming()).toEqual([]);
    const mine = JSON.stringify(
      (await browser.get('/me/teacher-profile')).body,
    );
    expect(mine).not.toContain('documents/');
    expect(mine).not.toContain('http');

    // Someone else's upload can't be claimed.
    const other = await join(taleem, 'teacher', 'غريب');
    const started = await browser.post(
      '/me/teacher-profile/id-document/uploads',
      { contentType: 'application/pdf', size: pdf.length },
    );
    const claimed = await other.browser.send(
      'put',
      '/me/teacher-profile/id-document',
      { key: (started.body as { key: string }).key },
    );
    expect(code(claimed.body)).toBe('invalid_id_document');
  });

  it('takes a sample only from the teacher’s own ready lessons', async () => {
    const owner = await join(taleem, 'teacher', 'صاحب الدرس');
    const other = await join(taleem, 'teacher', 'آخر');
    const lessonId = await readyLesson(taleem, owner.browser);
    const choose = (who: Someone, id: string) =>
      who.browser.send('put', '/me/teacher-profile/sample-lesson', {
        lessonId: id,
      });
    const stolen = await choose(other, lessonId);
    expect([stolen.status, code(stolen.body)]).toEqual([
      400,
      'invalid_sample_lesson',
    ]);
    const unready = await readyLesson(taleem, owner.browser);
    await taleem.db
      .update(lessons)
      .set({ state: 'processing' })
      .where(eq(lessons.id, unready));
    expect(code((await choose(owner, unready)).body)).toBe(
      'invalid_sample_lesson',
    );
    const choices = (
      await owner.browser.get('/me/teacher-profile/sample-lessons')
    ).body as { items: { id: string; courseTitle: string }[] };
    expect(choices.items.map(({ id }) => id)).toEqual([lessonId]);
    expect(
      (
        await owner.browser.get(
          `/me/teacher-profile/sample-lessons?cursor=${'-'.repeat(36)}`,
        )
      ).status,
    ).toBe(200);
    expect((await choose(owner, lessonId)).status).toBe(200);

    // Once sent, the document and the sample are fixed until the decision.
    await submitted(taleem, owner);
    expect((await choose(owner, lessonId)).status).toBe(409);
    const late = await owner.browser.post(
      '/me/teacher-profile/id-document/uploads',
      { contentType: 'image/png', size: 10 },
    );
    expect(code(late.body)).toBe('already_submitted');
  });
});

describe('deleting ID documents (media design §6)', () => {
  it('deletes them 30 days after the decision and 90 days after an unsent upload', async () => {
    const decided = await waitingTeacher('قديم');
    await admin.post(`/admin/teachers/${decided.profileId}/approve`);
    const waiting = await waitingTeacher('ينتظر');
    const unsent = await join(taleem, 'teacher', 'لم يرسل');
    await sendIdDocument(taleem, unsent.browser, await fakeIdDocument());
    const fresh = await join(taleem, 'teacher', 'جديد');
    await sendIdDocument(taleem, fresh.browser, await fakeIdDocument());
    const unsentId = (await profileOf(unsent.browser)).id;

    const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
    await taleem.db
      .update(teacherProfiles)
      .set({ idDocumentUploadedAt: ago(40), reviewedAt: ago(31) })
      .where(eq(teacherProfiles.id, decided.profileId));
    await taleem.db
      .update(teacherProfiles)
      .set({ idDocumentUploadedAt: ago(200), submittedAt: ago(150) })
      .where(eq(teacherProfiles.id, waiting.profileId));
    await taleem.db
      .update(teacherProfiles)
      .set({ idDocumentUploadedAt: ago(91) })
      .where(eq(teacherProfiles.id, unsentId));

    const keys = async () =>
      Object.fromEntries(
        (
          await taleem.db
            .select({
              id: teacherProfiles.id,
              key: teacherProfiles.idDocumentKey,
            })
            .from(teacherProfiles)
        ).map(({ id, key }) => [id, key]),
      );
    const before = await keys();
    await taleem.app
      .get(MaintenanceProcessor, { strict: false })
      .process({ name: 'delete-id-documents' });
    const after = await keys();
    expect(after[decided.profileId]).toBeNull();
    expect(after[unsentId]).toBeNull();
    expect(after[waiting.profileId]).toBe(before[waiting.profileId]);
    expect(after[(await profileOf(fresh.browser)).id]).not.toBeNull();
    const left = (await files('identity')).map(
      (entry) => `${entry.parentPath}/${entry.name}`,
    );
    for (const id of [decided.profileId, unsentId])
      expect(left.some((path) => path.includes(id))).toBe(false);
    // The result, the date and the admin stay.
    expect(
      (await admin.get(`/admin/teachers/${decided.profileId}`)).body,
    ).toMatchObject({ status: 'approved', idDocument: null });
  });
});
