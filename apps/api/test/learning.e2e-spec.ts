import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { courses, lessons, playCounts } from '../src/database/schema.js';
import type {
  CourseProgress,
  Learning,
} from '../src/learning/learning.schemas.js';
import { startApp, type TestApp } from './support/app.js';
import { approve, join, joinAdmin } from './support/people.js';

let taleem: TestApp;
let teacher: Awaited<ReturnType<typeof join>>;
beforeAll(async () => {
  taleem = await startApp();
  teacher = await join(taleem, 'teacher', 'أمل حسن');
  await approve(taleem, teacher);
});
afterAll(() => taleem.stop());

const code = (body: unknown) => (body as { errorCode: string }).errorCode;
/** A published course with ready lessons of 10 minutes. `free` says which are free. */
async function course(title: string, free: boolean[]) {
  const { body } = await teacher.browser.post('/me/courses', {
    title,
    subject: 'physics',
  });
  const { id } = body as { id: string };
  const rows = await taleem.db
    .insert(lessons)
    .values(
      free.map((isFree, index) => ({
        courseId: id,
        title: `${title} ${index + 1}`,
        position: index + 1,
        free: isFree,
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
  await taleem.db
    .update(courses)
    .set({ status: 'published', publishedAt: new Date() })
    .where(eq(courses.id, id));
  return { id, lessons: rows.map((row) => row.id) };
}
type Someone = Awaited<ReturnType<typeof join>>;
const save = ({ browser }: Someone, lesson: string, seconds: number) =>
  browser.send('put', `/me/learning/lessons/${lesson}`, { seconds });
const mine = async ({ browser }: Someone, query = '') =>
  (await browser.get(`/me/learning${query}`)).body as {
    items: Learning[];
    nextCursor: string | null;
  };
const place = async ({ browser }: Someone, id: string) =>
  (await browser.get(`/me/learning/courses/${id}`)).body as CourseProgress;

describe('learning', () => {
  it('continues where the student stopped (CAP-5)', async () => {
    const { id, lessons: l } = await course('الحركة', [true, true, false]);
    const student = await join(taleem, 'student', 'عمر');
    expect(await place(student, id)).toEqual({
      lessons: [],
      next: null,
      opensPaid: false,
    });
    expect((await save(student, l[0], 125)).body).toEqual({
      lessonId: l[0],
      seconds: 125,
      finished: false,
    });
    expect((await place(student, id)).next).toMatchObject({
      lessonId: l[0],
      seconds: 125,
    });

    // Near the end is finished, and playing it again does not undo that.
    expect((await save(student, l[0], 585)).body).toMatchObject({
      finished: true,
    });
    expect((await save(student, l[0], 30)).body).toMatchObject({
      seconds: 30,
      finished: true,
    });
    expect((await place(student, id)).next).toMatchObject({
      lessonId: l[1],
      seconds: 0,
    });
    const { items } = await mine(student);
    expect(items).toMatchObject([
      {
        course: { id, title: 'الحركة', lessons: 3 },
        finishedLessons: 1,
        next: { lessonId: l[1] },
      },
    ]);

    // The third lesson is paid: nothing is left to continue with.
    expect((await save(student, l[1], 9999)).body).toMatchObject({
      seconds: 600,
      finished: true,
    });
    expect((await place(student, id)).next).toBeNull();
    // Nobody else sees any of it.
    const other = await join(taleem, 'student', 'سلمى');
    expect((await mine(other)).items).toEqual([]);
    expect((await place(other, id)).lessons).toEqual([]);
  });

  it('saves only lessons the person may play (INV-3, INV-10)', async () => {
    const { id, lessons: l } = await course('الضغط', [true, false]);
    const student = await join(taleem, 'student', 'هبة');
    const refused = await save(student, l[1], 10);
    expect([refused.status, code(refused.body)]).toEqual([
      403,
      'subscription_needed',
    ]);
    expect((await save(teacher, l[1], 10)).status).toBe(200);
    expect((await place(teacher, id)).opensPaid).toBe(true);
    expect((await save(student, randomUUID(), 10)).status).toBe(404);
    expect((await save(student, l[0], -1)).status).toBe(400);
    const guest = taleem.browser();
    expect((await guest.get('/me/learning')).status).toBe(401);
    expect(
      (await guest.send('put', `/me/learning/lessons/${l[0]}`, { seconds: 1 }))
        .status,
    ).toBe(401);

    // A course that is hidden leaves the list, and its place is still there when it returns.
    await save(student, l[0], 44);
    const status = (value: 'published' | 'unpublished') =>
      taleem.db
        .update(courses)
        .set({ status: value })
        .where(eq(courses.id, id));
    await status('unpublished');
    expect((await mine(student)).items).toEqual([]);
    expect((await save(student, l[0], 50)).status).toBe(404);
    await status('published');
    expect((await mine(student)).items).toMatchObject([
      { next: { seconds: 44 } },
    ]);
  });

  it('lists the last course played first, page by page', async () => {
    const student = await join(taleem, 'student', 'طه');
    const made = [
      await course('دورة أ', [true, true]),
      await course('دورة ب', [true]),
      await course('دورة ج', [true]),
    ];
    for (const one of made) await save(student, one.lessons[0], 5);
    await save(student, made[0].lessons[1], 5);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await mine(
        student,
        `?limit=1${cursor ? `&cursor=${cursor}` : ''}`,
      );
      seen.push(...page.items.map((item) => item.course.title));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual(['دورة أ', 'دورة ج', 'دورة ب']);
    expect((await student.browser.get('/me/learning?cursor=no')).status).toBe(
      400,
    );
  });

  it('counts how lessons start, without names (OKR-5)', async () => {
    const guest = taleem.browser();
    const report = (startedAfterMs: number | null) =>
      guest.post('/play-reports', { version: 'audio', startedAfterMs });
    const answers = await Promise.all(
      [900, 1200, 8000, null].map((ms) => report(ms)),
    );
    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204, 204]);
    expect(
      (await guest.post('/play-reports', { version: 'hd', startedAfterMs: 1 }))
        .status,
    ).toBe(400);
    await taleem.db.insert(playCounts).values({
      day: '2020-01-01',
      version: 'light',
      outcome: 'failed',
      plays: 50,
    });
    const admin = await joinAdmin(taleem);
    expect((await admin.get('/admin/play-reports')).body).toEqual({
      days: 30,
      plays: 4,
      fast: 2,
      slow: 1,
      failed: 1,
    });
    // An admin with two steps only: others don't get past the second step.
    for (const browser of [guest, teacher.browser])
      expect((await browser.get('/admin/play-reports')).status).toBe(401);
  });
});
