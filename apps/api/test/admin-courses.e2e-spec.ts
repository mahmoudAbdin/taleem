import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AdminCourse, MyCourse } from '../src/courses/course.schemas.js';
import {
  adminAudit,
  courses,
  lessonProgress,
  lessons,
} from '../src/database/schema.js';
import type { Learning } from '../src/learning/learning.schemas.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import { approve, join, joinAdmin, readyLesson } from './support/people.js';

let taleem: TestApp;
let admin: Browser;
let teacher: Awaited<ReturnType<typeof join>>;
let teacherEmail: string;
beforeAll(async () => {
  taleem = await startApp();
  admin = await joinAdmin(taleem);
  teacher = await join(taleem, 'teacher', 'أمل حسن');
  await approve(taleem, teacher);
  teacherEmail = (await teacher.browser.get('/me')).body.user.email;
});
afterAll(() => taleem.stop());

const DESCRIPTION =
  'شرح كامل للحركة والقوة مع أمثلة محلولة من امتحانات الشهادة السودانية.';
const code = (body: unknown) => (body as { errorCode?: string }).errorCode;
const audit = (action: string) =>
  taleem.db.select().from(adminAudit).where(eq(adminAudit.action, action));

/** A published course of the approved teacher, with free ready lessons. */
async function published(title: string, count = 2) {
  const { body } = await teacher.browser.post('/me/courses', {
    title,
    subject: 'physics',
  });
  const { id } = body as { id: string };
  await teacher.browser.send('patch', `/me/courses/${id}`, {
    description: DESCRIPTION,
  });
  const rows = await taleem.db
    .insert(lessons)
    .values(
      Array.from({ length: count }, (_, index) => ({
        courseId: id,
        title: `${title} ${index + 1}`,
        position: index + 1,
        free: true,
        state: 'ready' as const,
        kind: 'audio' as const,
        fileName: 'a.mp3',
        fileSize: 1,
        fileType: 'audio/mpeg',
        originalKey: `lessons/${randomUUID()}`,
        mediaId: randomUUID(),
        versions: ['audio' as const],
        durationSeconds: 600,
      })),
    )
    .returning();
  const done = await teacher.browser.post(`/me/courses/${id}/publish`);
  if (done.status !== 200) throw new Error(JSON.stringify(done.body));
  return { id, lessons: rows.map((row) => row.id) };
}
const search = async (q: string) =>
  (
    (await taleem.browser().get(`/courses?q=${encodeURIComponent(q)}`))
      .body as { items: { id: string }[] }
  ).items.map(({ id }) => id);

describe('content removal by admins (CAP-8)', () => {
  it('removes a course from every student route, keeps it for the teacher, and records it', async () => {
    const { id, lessons: l } = await published('الموجات');
    const student = await join(taleem, 'student', 'عمر');
    expect(
      (
        await student.browser.send('put', `/me/learning/lessons/${l[0]}`, {
          seconds: 60,
        })
      ).status,
    ).toBe(200);
    expect(await search('الموجات')).toEqual([id]);

    // No reason: nothing changes.
    for (const reason of [undefined, '', '   '])
      expect(
        (await admin.post(`/admin/courses/${id}/remove`, { reason })).status,
      ).toBe(400);
    expect((await taleem.browser().get(`/courses/${id}`)).status).toBe(200);

    const reason = 'الدورة تنسخ محتوى معلم آخر دون إذن';
    const done = await admin.post(`/admin/courses/${id}/remove`, { reason });
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({
      status: 'removed',
      removalReason: reason,
    });

    // INV-10: gone from search, the page, the player and the student's courses, at once.
    expect(await search('الموجات')).toEqual([]);
    for (const browser of [taleem.browser(), student.browser]) {
      expect((await browser.get(`/courses/${id}`)).status).toBe(404);
      expect((await browser.post(`/lessons/${l[0]}/play`)).status).toBe(404);
    }
    expect(
      (
        (await student.browser.get('/me/learning')).body as {
          items: Learning[];
        }
      ).items,
    ).toEqual([]);
    expect(
      (await student.browser.get(`/me/learning/courses/${id}`)).status,
    ).toBe(404);
    expect(
      (
        await student.browser.send('put', `/me/learning/lessons/${l[0]}`, {
          seconds: 90,
        })
      ).status,
    ).toBe(404);
    // INV-12: the student's place and the lessons are kept.
    expect(
      await taleem.db
        .select({ seconds: lessonProgress.seconds })
        .from(lessonProgress)
        .where(eq(lessonProgress.lessonId, l[0])),
    ).toEqual([{ seconds: 60 }]);
    expect(await taleem.db.$count(lessons, eq(lessons.courseId, id))).toBe(2);

    // The teacher sees it, with the reason.
    const mine = (await teacher.browser.get(`/me/courses/${id}`))
      .body as MyCourse;
    expect(mine).toMatchObject({ status: 'removed', removalReason: reason });
    expect(Date.parse(mine.removedAt!)).toBeGreaterThan(Date.now() - 60_000);
    expect(mine.lessons).toHaveLength(2);
    // Staff still play it: the teacher owns it, admins review it.
    expect((await teacher.browser.post(`/lessons/${l[0]}/play`)).status).toBe(
      200,
    );
    expect((await admin.post(`/lessons/${l[0]}/play`)).status).toBe(200);

    const [row] = await audit('course.removed');
    expect(row).toMatchObject({ details: { courseId: id, reason } });
    const [stored] = await taleem.db
      .select()
      .from(courses)
      .where(eq(courses.id, id));
    expect(stored.removedBy).toBe(row.adminId);

    // INV-5: in the teacher's language, naming the course, with the reason and the editor.
    const email = await taleem.email(
      teacherEmail,
      /أزال فريق تعليم إحدى دوراتك/,
    );
    expect(email.html).toContain('الموجات');
    expect(email.html).toContain(reason);
    expect(email.url).toBe(`http://localhost:3000/ar/account/courses/${id}`);

    // Twice: unchanged.
    const again = await admin.post(`/admin/courses/${id}/remove`, {
      reason: 'مرة أخرى',
    });
    expect([again.status, code(again.body)]).toEqual([409, 'course_removed']);
    expect(await audit('course.removed')).toHaveLength(1);
  });

  it('lets the teacher change nothing in a removed course (INV-12)', async () => {
    const { id, lessons: l } = await published('الحرارة');
    await admin.post(`/admin/courses/${id}/remove`, { reason: 'مخالف' });
    const path = `/me/courses/${id}`;
    const answers = [
      await teacher.browser.send('patch', path, { title: 'عنوان جديد' }),
      await teacher.browser.post(`${path}/publish`),
      await teacher.browser.post(`${path}/unpublish`),
      await teacher.browser.send('delete', path),
      await teacher.browser.post(`${path}/cover/uploads`, {
        contentType: 'image/png',
        size: 100,
      }),
      await teacher.browser.send('put', `${path}/cover`, { key: 'x' }),
      await teacher.browser.send('delete', `${path}/cover`),
      await teacher.browser.send('put', `${path}/lessons/order`, {
        ids: [...l].reverse(),
      }),
      await teacher.browser.post(`${path}/lessons`, {
        title: 'درس',
        file: { name: 'a.mp3', type: 'audio/mpeg', size: 10 },
      }),
      await teacher.browser.send('patch', `/me/lessons/${l[0]}`, {
        title: 'جديد',
      }),
      await teacher.browser.send('delete', `/me/lessons/${l[0]}`),
    ];
    expect(answers.map(({ status, body }) => [status, code(body)])).toEqual(
      answers.map(() => [409, 'course_removed']),
    );
    const [stored] = await taleem.db
      .select()
      .from(courses)
      .where(eq(courses.id, id));
    expect(stored).toMatchObject({ status: 'removed', title: 'الحرارة' });
  });

  it('removes one lesson and leaves the rest of the course', async () => {
    const { id, lessons: l } = await published('البصريات', 3);
    const reason = 'صوت الدرس غير مناسب';
    const done = await admin.post(`/admin/lessons/${l[1]}/remove`, { reason });
    expect(done.status).toBe(200);
    const view = done.body as AdminCourse;
    expect(view).toMatchObject({ id, status: 'published' });
    expect(view.lessons[1]).toMatchObject({ id: l[1], removalReason: reason });

    const page = await taleem.browser().get(`/courses/${id}`);
    expect(page.status).toBe(200);
    expect(
      (page.body as { lessons: { id: string }[] }).lessons.map((x) => x.id),
    ).toEqual([l[0], l[2]]);
    const student = await join(taleem, 'student', 'هبة');
    expect((await student.browser.post(`/lessons/${l[1]}/play`)).status).toBe(
      404,
    );
    expect((await student.browser.post(`/lessons/${l[0]}/play`)).status).toBe(
      200,
    );
    expect(
      (
        await student.browser.send('put', `/me/learning/lessons/${l[1]}`, {
          seconds: 5,
        })
      ).status,
    ).toBe(404);
    // Counted nowhere: the card says two lessons.
    expect(
      (
        (
          await taleem
            .browser()
            .get(`/courses?q=${encodeURIComponent('البصريات')}`)
        ).body as { items: { lessons: number }[] }
      ).items,
    ).toMatchObject([{ lessons: 2 }]);

    expect(await audit('lesson.removed')).toMatchObject([
      { details: { lessonId: l[1], courseId: id, reason } },
    ]);
    const email = await taleem.email(teacherEmail, /أزال فريق تعليم أحد دروسك/);
    expect(email.html).toContain('البصريات 2');
    expect(email.html).toContain(reason);
    expect(email.url).toContain(`/ar/account/courses/${id}`);

    // The teacher sees it marked, and can't change, replace or delete it.
    const mine = (await teacher.browser.get(`/me/courses/${id}`))
      .body as MyCourse;
    expect(mine.lessons[1]).toMatchObject({ removalReason: reason });
    expect(mine.lessons[0]).toMatchObject({ removalReason: null });
    const lesson = `/me/lessons/${l[1]}`;
    const answers = [
      await teacher.browser.send('patch', lesson, { free: false }),
      await teacher.browser.send('delete', lesson),
      await teacher.browser.post(`${lesson}/upload`, {
        name: 'b.mp3',
        type: 'audio/mpeg',
        size: 10,
      }),
      await teacher.browser.post(`${lesson}/upload/parts`, { numbers: [1] }),
      await teacher.browser.post(`${lesson}/upload/complete`),
    ];
    expect(answers.map(({ status, body }) => [status, code(body)])).toEqual(
      answers.map(() => [409, 'lesson_removed']),
    );
    // The rest of the course is still the teacher's to change.
    expect(
      (
        await teacher.browser.send('patch', `/me/lessons/${l[0]}`, {
          free: false,
        })
      ).status,
    ).toBe(200);
    // Reordering a live course moves its removed lesson too: students never see it.
    const order = [l[2], l[1], l[0]];
    const moved = await teacher.browser.send(
      'put',
      `/me/courses/${id}/lessons/order`,
      { ids: order },
    );
    expect(moved.status).toBe(200);
    expect((moved.body as MyCourse).lessons.map((x) => x.id)).toEqual(order);

    const again = await admin.post(`/admin/lessons/${l[1]}/remove`, { reason });
    expect([again.status, code(again.body)]).toEqual([409, 'lesson_removed']);
    expect(
      (await admin.post(`/admin/lessons/${randomUUID()}/remove`, { reason }))
        .status,
    ).toBe(404);
  });

  it('keeps one lesson students can see in a published course', async () => {
    const { id, lessons: l } = await published('الكهرباء', 2);
    await admin.post(`/admin/lessons/${l[0]}/remove`, { reason: 'مخالف' });
    // The removed lesson does not count: the last visible one stays.
    const refused = await teacher.browser.send('delete', `/me/lessons/${l[1]}`);
    expect([refused.status, code(refused.body)]).toEqual([
      400,
      'course_incomplete',
    ]);
    expect(await taleem.db.$count(lessons, eq(lessons.courseId, id))).toBe(2);
  });

  it('restores a course unpublished, and a lesson to its course', async () => {
    const { id, lessons: l } = await published('الصوت');
    const notRemoved = await admin.post(`/admin/courses/${id}/restore`);
    expect([notRemoved.status, code(notRemoved.body)]).toEqual([
      409,
      'not_removed',
    ]);
    const lessonNotRemoved = await admin.post(`/admin/lessons/${l[0]}/restore`);
    expect([lessonNotRemoved.status, code(lessonNotRemoved.body)]).toEqual([
      409,
      'not_removed',
    ]);

    await admin.post(`/admin/lessons/${l[0]}/remove`, { reason: 'مخالف' });
    await admin.post(`/admin/courses/${id}/remove`, { reason: 'مخالف كثيرًا' });
    taleem.clearMail();

    const restored = await admin.post(`/admin/courses/${id}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body).toMatchObject({
      status: 'unpublished',
      removalReason: null,
      removedAt: null,
    });
    expect(await audit('course.restored')).toMatchObject([
      { details: { courseId: id } },
    ]);
    expect(
      (await taleem.email(teacherEmail, /أعاد فريق تعليم إحدى دوراتك/)).html,
    ).toContain('الصوت');
    // Still hidden until the teacher publishes it again.
    expect((await taleem.browser().get(`/courses/${id}`)).status).toBe(404);
    expect(
      (await teacher.browser.post(`/me/courses/${id}/publish`)).body,
    ).toMatchObject({ status: 'published', removalReason: null });
    let page = await taleem.browser().get(`/courses/${id}`);
    expect((page.body as { lessons: unknown[] }).lessons).toHaveLength(1);

    const lesson = await admin.post(`/admin/lessons/${l[0]}/restore`);
    expect(lesson.status).toBe(200);
    expect((lesson.body as AdminCourse).lessons[0]).toMatchObject({
      removalReason: null,
      removedAt: null,
    });
    page = await taleem.browser().get(`/courses/${id}`);
    expect(
      (page.body as { lessons: { id: string }[] }).lessons.map((x) => x.id),
    ).toEqual(l);
    expect(await audit('lesson.restored')).toMatchObject([
      { details: { lessonId: l[0], courseId: id } },
    ]);
    expect(
      (await taleem.email(teacherEmail, /أعاد فريق تعليم أحد دروسك/)).html,
    ).toContain('الصوت 1');
  });

  it('never offers or accepts a sample lesson from a removed course', async () => {
    const waiting = await join(taleem, 'teacher', 'مسودة');
    const lesson = await readyLesson(taleem, waiting.browser);
    const [row] = await taleem.db
      .select({ courseId: lessons.courseId })
      .from(lessons)
      .where(eq(lessons.id, lesson));
    await admin.post(`/admin/courses/${row.courseId}/remove`, {
      reason: 'مخالف',
    });
    const choices = await waiting.browser.get(
      '/me/teacher-profile/sample-lessons',
    );
    expect((choices.body as { items: unknown[] }).items).toEqual([]);
    const refused = await waiting.browser.send(
      'put',
      '/me/teacher-profile/sample-lesson',
      { lessonId: lesson },
    );
    expect([refused.status, code(refused.body)]).toEqual([
      400,
      'invalid_sample_lesson',
    ]);
  });

  it('shows admins any course, and links it from the teacher review', async () => {
    const { body } = await teacher.browser.post('/me/courses', {
      title: 'مسودة سرية',
      subject: 'physics',
    });
    const { id } = body as { id: string };
    const view = await admin.get(`/admin/courses/${id}`);
    expect(view.body).toMatchObject({
      id,
      status: 'draft',
      publishedAt: null,
      lessons: [],
    });
    const profile = (view.body as AdminCourse).teacher.id;
    const review = await admin.get(`/admin/teachers/${profile}`);
    expect(
      (review.body as { courses: { id: string; status: string }[] }).courses,
    ).toContainEqual({ id, title: 'مسودة سرية', status: 'draft' });
    expect((await admin.get(`/admin/courses/${randomUUID()}`)).status).toBe(
      404,
    );

    // A draft that was never published comes back as a draft.
    taleem.clearMail();
    await admin.post(`/admin/courses/${id}/remove`, { reason: 'مخالف' });
    expect(
      (await admin.post(`/admin/courses/${id}/restore`)).body,
    ).toMatchObject({ status: 'draft' });
    // The email says it is a draft again, not that it can be published "again".
    expect(
      (await taleem.email(teacherEmail, /أعاد فريق تعليم إحدى دوراتك/)).html,
    ).toContain('عادت مسودة');
  });

  it('is only for admins with two-step login', async () => {
    const { id, lessons: l } = await published('الضغط');
    const student = await join(taleem, 'student', 'طالب');
    const reason = { reason: 'مخالف' };
    for (const browser of [teacher.browser, student.browser])
      for (const call of [
        () => browser.get(`/admin/courses/${id}`),
        () => browser.post(`/admin/courses/${id}/remove`, reason),
        () => browser.post(`/admin/courses/${id}/restore`),
        () => browser.post(`/admin/lessons/${l[0]}/remove`, reason),
        () => browser.post(`/admin/lessons/${l[0]}/restore`),
      ])
        expect([401, 403]).toContain((await call()).status);
    expect(
      (await taleem.browser().post(`/admin/courses/${id}/remove`, reason))
        .status,
    ).toBe(401);

    const halfway = taleem.browser();
    await halfway.post('/auth/sign-in', {
      email: 'boss@example.com',
      password: 'khartoum-bridge-evening-52',
    });
    const refused = await halfway.post(`/admin/courses/${id}/remove`, reason);
    expect(code(refused.body)).toBe('mfa_required');
    expect((await taleem.browser().get(`/courses/${id}`)).status).toBe(200);
  });
});
