import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { InvitationsService } from '../../src/admin/invitations.service.js';
import { courses, lessons, users } from '../../src/database/schema.js';
import type { Browser, TestApp } from './app.js';
import { authenticatorCode } from './authenticator.js';

let count = 0;
/** A signed-in person with a verified email. */
export async function join(
  taleem: TestApp,
  role: 'teacher' | 'student',
  name: string,
  verified = true,
) {
  const browser = taleem.browser();
  browser.ip = `203.0.113.${++count}`;
  const { body } = await browser.post('/auth/sign-up', {
    name,
    email: `someone${count}@example.com`,
    password: 'a calm river at night',
    role,
  });
  const { id } = (body as { user: { id: string } }).user;
  if (verified)
    await taleem.db
      .update(users)
      .set({ emailVerified: true })
      .where(eq(users.id, id));
  return { browser, id };
}

/** A generated picture standing in for an ID document. Never a real one. */
export const fakeIdDocument = () =>
  sharp({
    create: { width: 300, height: 200, channels: 3, background: '#c8d6cf' },
  })
    .png()
    .toBuffer();

/** Uploads a file as the teacher's ID document. Returns the API's answer to using it. */
export async function sendIdDocument(
  taleem: TestApp,
  browser: Browser,
  data: Buffer,
  contentType = 'image/png',
) {
  const started = await browser.post(
    '/me/teacher-profile/id-document/uploads',
    {
      contentType,
      size: data.length,
    },
  );
  if (started.status !== 201) return started;
  const link = started.body as {
    key: string;
    url: string;
    headers: Record<string, string>;
  };
  const { pathname, search } = new URL(link.url);
  await request(taleem.app.getHttpServer())
    .put(pathname + search)
    .set(link.headers)
    .send(data);
  return browser.send('put', '/me/teacher-profile/id-document', {
    key: link.key,
  });
}

/** A ready lesson in a new draft course of this teacher, as the media worker would leave it. */
export async function readyLesson(taleem: TestApp, browser: Browser) {
  const { body } = await browser.get('/me/teacher-profile');
  const [course] = await taleem.db
    .insert(courses)
    .values({
      profileId: (body as { id: string }).id,
      subjectId: 'physics',
      title: 'دروس تجريبية',
    })
    .returning();
  const [lesson] = await taleem.db
    .insert(lessons)
    .values({
      courseId: course.id,
      title: 'درس العينة',
      position: 1,
      state: 'ready',
      kind: 'audio',
      fileName: 'sample.mp3',
      fileSize: 1,
      fileType: 'audio/mpeg',
      originalKey: `lessons/${randomUUID()}`,
      mediaId: randomUUID(),
      versions: ['audio'],
      durationSeconds: 300,
    })
    .returning();
  return lesson.id;
}

/** A complete page with an ID document and a sample lesson, sent for approval. Returns the profile id. */
export async function submitted(
  taleem: TestApp,
  teacher: { browser: Browser },
  changes: object = {},
) {
  const saved = await teacher.browser.send('patch', '/me/teacher-profile', {
    bio: 'أدرّس الفيزياء لطلاب الشهادة السودانية منذ سنوات، وأشرح كل فكرة بمثال.',
    school: 'مدرسة الخرطوم الثانوية',
    yearsExperience: 12,
    subjects: ['physics'],
    ...changes,
  });
  if (saved.status !== 200) throw new Error(JSON.stringify(saved.body));
  await sendIdDocument(taleem, teacher.browser, await fakeIdDocument());
  await teacher.browser.send('put', '/me/teacher-profile/sample-lesson', {
    lessonId: await readyLesson(taleem, teacher.browser),
  });
  const sent = await teacher.browser.post('/me/teacher-profile/submit');
  if (sent.status !== 200) throw new Error(JSON.stringify(sent.body));
  return (saved.body as { id: string }).id;
}

/** Sends the page and has an admin approve it, as on the admin page. Returns the profile id. */
export async function approve(
  taleem: TestApp,
  teacher: { browser: Browser },
  changes: object = {},
) {
  const id = await submitted(taleem, teacher, changes);
  const admin = await joinAdmin(taleem);
  const done = await admin.post(`/admin/teachers/${id}/approve`);
  if (done.status !== 200) throw new Error(JSON.stringify(done.body));
  return id;
}

const admins = new WeakMap<TestApp, Promise<Browser>>();

/** The first admin, signed in with both steps. The same one each time for one app. */
export function joinAdmin(taleem: TestApp): Promise<Browser> {
  if (!admins.has(taleem)) admins.set(taleem, firstAdmin(taleem));
  return admins.get(taleem)!;
}

async function firstAdmin(taleem: TestApp): Promise<Browser> {
  const link = await taleem.app
    .get(InvitationsService, { strict: false })
    .inviteFirst('boss@example.com', 'en');
  const browser = taleem.browser();
  await browser.post('/admin/invitations/accept', {
    token: decodeURIComponent(link.split('#token=')[1]),
    name: 'Huda',
    password: 'khartoum-bridge-evening-52',
  });
  const { body } = await browser.post('/auth/second-step/setup');
  await browser.post('/auth/second-step/confirm', {
    code: authenticatorCode((body as { secret: string }).secret),
  });
  return browser;
}
