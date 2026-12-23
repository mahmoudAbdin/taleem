import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { LessonsService } from '../src/courses/lessons.service.js';
import type { MyCourse, Play, Upload } from '../src/courses/course.schemas.js';
import { lessons, users } from '../src/database/schema.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import { approve, join, joinAdmin } from './support/people.js';

const DESCRIPTION =
  'شرح كامل للحركة والقوة مع أمثلة محلولة من امتحانات الشهادة السودانية.';
const FILE = Buffer.from('pretend this is a recording');
const audio = { name: 'lesson 1.mp3', type: 'audio/mpeg', size: FILE.length };

let taleem: TestApp;
beforeAll(async () => {
  taleem = await startApp();
});
afterAll(() => taleem.stop());

async function newCourse(browser: Browser, title = 'الميكانيكا') {
  const { status, body } = await browser.post('/me/courses', {
    title,
    subject: 'physics',
  });
  expect(status).toBe(201);
  return body as MyCourse;
}
async function addLesson(
  browser: Browser,
  courseId: string,
  title = 'الدرس الأول',
  free = false,
) {
  const { status, body } = await browser.post(
    `/me/courses/${courseId}/lessons`,
    { title, free, file: audio },
  );
  expect(status).toBe(201);
  return body as { lesson: MyCourse['lessons'][number]; upload: Upload };
}
const send = (upload: Upload, data = FILE) => {
  if (upload.mode !== 'single') throw new Error('expected one request');
  const { pathname, search } = new URL(upload.url);
  return request(taleem.app.getHttpServer())
    .put(pathname + search)
    .set(upload.headers)
    .send(data);
};
/** What the media worker does, without FFmpeg. */
async function converted(id: string) {
  const mediaId = randomUUID();
  await taleem.db
    .update(lessons)
    .set({
      state: 'ready',
      mediaId,
      versions: ['audio'],
      durationSeconds: 600,
    })
    .where(eq(lessons.id, id));
  return mediaId;
}
const code = (body: unknown) => (body as { errorCode: string }).errorCode;

describe('courses', () => {
  it('goes from a draft to a page students can open (CAP-4)', async () => {
    const teacher = await join(taleem, 'teacher', 'أمل حسن');
    const visitor = taleem.browser();
    const course = await newCourse(teacher.browser);
    expect(course).toMatchObject({
      status: 'draft',
      missing: ['description', 'lesson'],
      deletable: true,
    });
    const publish = () =>
      teacher.browser.post(`/me/courses/${course.id}/publish`);
    let response = await publish();
    expect([response.status, code(response.body)]).toEqual([
      400,
      'course_incomplete',
    ]);

    await teacher.browser.send('patch', `/me/courses/${course.id}`, {
      description: DESCRIPTION,
    });
    const free = await addLesson(teacher.browser, course.id, 'مقدمة', true);
    const paid = await addLesson(teacher.browser, course.id, 'السرعة');
    for (const { lesson, upload } of [free, paid]) {
      expect((await send(upload)).status).toBeLessThan(300);
      const { body } = await teacher.browser.post(
        `/me/lessons/${lesson.id}/upload/complete`,
      );
      expect(body).toMatchObject({ state: 'processing' });
    }
    expect((await publish()).status).toBe(400); // still converting
    await converted(free.lesson.id);
    await converted(paid.lesson.id);
    response = await publish();
    expect(response.body).toMatchObject({
      status: 'published',
      missing: [],
      deletable: false,
      teacherApproved: false,
    });

    // INV-10: published, but its teacher is not approved.
    const page = `/courses/${course.id}`;
    expect((await visitor.get(page)).status).toBe(404);
    expect((await visitor.post(`/lessons/${free.lesson.id}/play`)).status).toBe(
      404,
    );
    await approve(taleem, teacher);
    const { body } = await visitor.get(page);
    expect(body).toMatchObject({
      title: 'الميكانيكا',
      teacher: { name: 'أمل حسن' },
      freeLessons: 1,
      durationSeconds: 1200,
      lessons: [
        { title: 'مقدمة', free: true },
        { title: 'السرعة', free: false },
      ],
    });
    expect(JSON.stringify(body)).not.toContain('fileName');

    await teacher.browser.post(`/me/courses/${course.id}/unpublish`);
    expect((await visitor.get(page)).status).toBe(404);
    await publish();
    expect((await visitor.get(page)).status).toBe(200);
    await taleem.db
      .update(users)
      .set({ suspendedAt: new Date() })
      .where(eq(users.id, teacher.id));
    expect((await visitor.get(page)).status).toBe(404);
  });

  it('opens free lessons to everybody and paid lessons to nobody yet (INV-3, INV-6)', async () => {
    const teacher = await join(taleem, 'teacher', 'ياسر');
    await approve(taleem, teacher);
    const { id } = await newCourse(teacher.browser);
    await teacher.browser.send('patch', `/me/courses/${id}`, {
      description: DESCRIPTION,
    });
    const free = (await addLesson(teacher.browser, id, 'مجاني', true)).lesson;
    const paid = (await addLesson(teacher.browser, id, 'مدفوع')).lesson;
    const waiting = (await addLesson(teacher.browser, id, 'لم يصل', true))
      .lesson;
    await converted(free.id);
    await converted(paid.id);
    const student = await join(taleem, 'student', 'طالب');
    const play = (browser: Browser, lesson: string) =>
      browser.post(`/lessons/${lesson}/play`);
    expect((await play(student.browser, free.id)).status).toBe(404); // a draft
    expect((await play(teacher.browser, paid.id)).status).toBe(200);
    await teacher.browser.post(`/me/courses/${id}/publish`);

    for (const browser of [taleem.browser(), student.browser]) {
      const { status, body } = await play(browser, free.id);
      expect(status).toBe(200);
      const { audio: link, light, expiresAt } = body as Play;
      expect(link).toMatch(/\/api\/v1\/media\/\d{10}\.[\w-]{43}\/.*\.m3u8$/);
      expect(light).toBeNull();
      expect(Date.parse(expiresAt) - Date.now()).toBeLessThan(7_200_001);
      const refused = await play(browser, paid.id);
      expect([refused.status, code(refused.body)]).toEqual([
        403,
        'subscription_needed',
      ]);
      expect((await play(browser, waiting.id)).status).toBe(404);
    }
    const wrong = await request(taleem.app.getHttpServer()).get(
      `/api/v1/media/9999999999.${'a'.repeat(43)}/${randomUUID()}/audio.m3u8`,
    );
    expect(wrong.status).toBe(403);
  });

  it('keeps teachers out of each other’s courses, and students out of all', async () => {
    const [owner, other, student] = await Promise.all([
      join(taleem, 'teacher', 'مالك'),
      join(taleem, 'teacher', 'آخر'),
      join(taleem, 'student', 'طالبة'),
    ]);
    const { id } = await newCourse(owner.browser);
    const { lesson } = await addLesson(owner.browser, id);
    for (const [browser, status] of [
      [other.browser, 404],
      [student.browser, 403],
      [taleem.browser(), 401],
    ] as const) {
      const answers = await Promise.all([
        browser.get(`/me/courses/${id}`),
        browser.send('patch', `/me/courses/${id}`, { title: 'سرقة' }),
        browser.send('delete', `/me/courses/${id}`),
        browser.post(`/me/courses/${id}/publish`),
        browser.post(`/me/courses/${id}/lessons`, {
          title: 'درس',
          file: audio,
        }),
        browser.send('put', `/me/courses/${id}/lessons/order`, {
          ids: [lesson.id],
        }),
        browser.send('patch', `/me/lessons/${lesson.id}`, { free: true }),
        browser.send('delete', `/me/lessons/${lesson.id}`),
        browser.post(`/me/lessons/${lesson.id}/upload`, audio),
        browser.post(`/me/lessons/${lesson.id}/upload/complete`),
      ]);
      expect(answers.map((answer) => answer.status)).toEqual(
        answers.map(() => status),
      );
    }
    expect(
      (await other.browser.post(`/lessons/${lesson.id}/play`)).status,
    ).toBe(404);
    expect((await owner.browser.get(`/me/courses/not-an-id`)).status).toBe(404);
  });

  it('protects a published course from losing what it needs', async () => {
    const { browser } = await join(taleem, 'teacher', 'هدى');
    const { id } = await newCourse(browser);
    const path = `/me/courses/${id}`;
    await browser.send('patch', path, { description: DESCRIPTION });
    const first = (await addLesson(browser, id)).lesson;
    const second = (await addLesson(browser, id, 'الثاني')).lesson;
    await converted(first.id);
    await converted(second.id);
    await browser.post(`${path}/publish`);
    let response = await browser.send('patch', path, { description: 'قصير' });
    expect(code(response.body)).toBe('course_incomplete');
    // Two deletions at once: one lesson must stay.
    const deleted = await Promise.all(
      [first, second].map(({ id: lesson }) =>
        browser.send('delete', `/me/lessons/${lesson}`),
      ),
    );
    expect(deleted.map(({ status }) => status).sort()).toEqual([204, 400]);
    response = await browser.send('delete', path);
    expect(code(response.body)).toBe('course_was_published');

    // Removed by Taleem (E06): nothing can be changed or published again.
    const admin = await joinAdmin(taleem);
    expect(
      (await admin.post(`/admin/courses/${id}/remove`, { reason: 'مخالف' }))
        .status,
    ).toBe(200);
    for (const answer of [
      await browser.send('patch', path, { title: 'عنوان جديد' }),
      await browser.post(`${path}/publish`),
      await browser.post(`${path}/lessons`, { title: 'درس', file: audio }),
    ])
      expect(code(answer.body)).toBe('course_removed');

    const draft = await newCourse(browser);
    await addLesson(browser, draft.id);
    expect(
      (await browser.send('delete', `/me/courses/${draft.id}`)).status,
    ).toBe(204);
    expect(
      await taleem.db.$count(lessons, eq(lessons.courseId, draft.id)),
    ).toBe(0);
  });

  it('checks uploads itself instead of believing the browser', async () => {
    const { browser } = await join(taleem, 'teacher', 'سارة');
    const { id } = await newCourse(browser);
    const bad = async (file: object) =>
      (await browser.post(`/me/courses/${id}/lessons`, { title: 'درس', file }))
        .status;
    expect(await bad({ ...audio, type: 'application/zip' })).toBe(400);
    expect(await bad({ ...audio, size: 600 * 1024 ** 2 })).toBe(400);
    expect(
      await bad({ name: 'a.mp4', type: 'video/mp4', size: 6 * 1024 ** 3 }),
    ).toBe(400);

    const { lesson, upload } = await addLesson(browser, id);
    const path = `/me/lessons/${lesson.id}/upload`;
    const early = await browser.post(`${path}/complete`);
    expect([early.status, code(early.body)]).toEqual([
      400,
      'upload_incomplete',
    ]);
    expect((await send(upload, Buffer.from('short'))).status).toBe(403);
    expect(code((await browser.post(`${path}/complete`)).body)).toBe(
      'upload_incomplete',
    );

    // The same file continues; another file starts again under a new name.
    const again = await browser.post(path, audio);
    expect(again.status).toBe(200);
    const other = await browser.post(path, { ...audio, name: 'other.mp3' });
    const next = (other.body as { upload: Upload }).upload;
    if (next.mode !== 'single' || upload.mode !== 'single') throw new Error();
    expect(new URL(next.url).search).not.toBe(new URL(upload.url).search);
    expect((await send(next)).status).toBeLessThan(300);
    expect((await browser.post(`${path}/complete`)).status).toBe(200);
    expect((await browser.post(`${path}/complete`)).status).toBe(200); // pressed twice
    expect(code((await browser.post(path, audio)).body)).toBe('upload_closed');

    const unverified = await join(taleem, 'teacher', 'جديد', false);
    const course = await newCourse(unverified.browser);
    const refused = await unverified.browser.post(
      `/me/courses/${course.id}/lessons`,
      { title: 'درس', file: audio },
    );
    expect(code(refused.body)).toBe('email_unverified');
  });

  it('closes lessons whose file never arrived', async () => {
    const { browser } = await join(taleem, 'teacher', 'عمر');
    const { id } = await newCourse(browser);
    const old = (await addLesson(browser, id)).lesson;
    const recent = (await addLesson(browser, id)).lesson;
    await taleem.db
      .update(lessons)
      .set({ updatedAt: new Date(Date.now() - 8 * 86_400_000) })
      .where(eq(lessons.id, old.id));
    await taleem.app.get(LessonsService, { strict: false }).closeUnfinished();
    const { body } = await browser.get(`/me/courses/${id}`);
    expect(
      (body as MyCourse).lessons.map(({ state, failure }) => [state, failure]),
    ).toEqual([
      ['failed', 'upload_expired'],
      ['uploading', null],
    ]);
    const again = await browser.post(`/me/lessons/${old.id}/upload`, audio);
    expect(again.body).toMatchObject({
      lesson: { state: 'uploading', failure: null },
    });
    const order = { ids: [recent.id, old.id] };
    const moved = await browser.send(
      'put',
      `/me/courses/${id}/lessons/order`,
      order,
    );
    expect((moved.body as MyCourse).lessons.map(({ id: i }) => i)).toEqual(
      order.ids,
    );
    expect(
      (
        await browser.send('put', `/me/courses/${id}/lessons/order`, {
          ids: [old.id, old.id],
        })
      ).status,
    ).toBe(400);
  });

  it('finds courses by title, teacher and subject, page by page', async () => {
    const teacher = await join(taleem, 'teacher', 'إبراهيم الطيّب');
    await approve(taleem, teacher);
    for (const title of ['الكهرباء الساكنة', 'الضوء والعدسات']) {
      const { id } = await newCourse(teacher.browser, title);
      await teacher.browser.send('patch', `/me/courses/${id}`, {
        description: DESCRIPTION,
      });
      await converted((await addLesson(teacher.browser, id)).lesson.id);
      await teacher.browser.post(`/me/courses/${id}/publish`);
    }
    await newCourse(teacher.browser, 'مسودة الكهرباء');
    type Found = {
      items: { title: string; teacher: { id: string } }[];
      nextCursor: string | null;
    };
    const find = async (query: string) =>
      (await taleem.browser().get(`/courses?${query}`)).body as Found;
    const titles = async (q: string) =>
      (await find(`q=${encodeURIComponent(q)}`)).items.map(
        ({ title }) => title,
      );
    expect(await titles('كهرباء')).toEqual(['الكهرباء الساكنة']);
    expect(await titles('ابراهيم الضوء')).toEqual(['الضوء والعدسات']);
    expect(await titles('100%')).toEqual([]);
    const all = await find(`q=${encodeURIComponent('ابراهيم')}&limit=1`);
    expect(all.items).toHaveLength(1);
    const rest = await find(
      `teacher=${all.items[0].teacher.id}&limit=1&cursor=${all.nextCursor}`,
    );
    expect(rest).toMatchObject({
      items: [{ title: 'الكهرباء الساكنة' }],
      nextCursor: null,
    });
    expect((await find('subject=maths')).items).toEqual([]);
  });

  it('makes a cover without hidden details, and keeps its subject in use', async () => {
    const { browser } = await join(taleem, 'teacher', 'ليلى');
    const { id } = await newCourse(browser);
    const picture = await sharp({
      create: { width: 1200, height: 900, channels: 3, background: '#0b5d3b' },
    })
      .png()
      .toBuffer();
    const { body } = await browser.post(`/me/courses/${id}/cover/uploads`, {
      contentType: 'image/png',
      size: picture.length,
    });
    const link = body as { key: string } & Extract<Upload, { mode: 'single' }>;
    await send({ ...link, mode: 'single' }, picture);
    const saved = await browser.send('put', `/me/courses/${id}/cover`, {
      key: link.key,
    });
    const { cover } = saved.body as MyCourse;
    const image = await request(taleem.app.getHttpServer())
      .get(new URL(cover!.large).pathname)
      .buffer();
    expect(await sharp(image.body as Buffer).metadata()).toMatchObject({
      format: 'webp',
      width: 800,
      height: 450,
    });
    const without = await browser.send('delete', `/me/courses/${id}/cover`);
    expect((without.body as MyCourse).cover).toBeNull();
  });
});
