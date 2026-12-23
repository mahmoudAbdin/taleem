import { readdir } from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { users } from '../src/database/schema.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import {
  approve,
  fakeIdDocument,
  joinAdmin,
  readyLesson,
  sendIdDocument,
  submitted,
} from './support/people.js';

const BIO =
  'أدرّس الفيزياء لطلاب الشهادة السودانية منذ سنوات، وأشرح كل فكرة بمثال من الحياة.';
const complete = {
  bio: BIO,
  school: 'مدرسة الخرطوم الثانوية',
  yearsExperience: 12,
  subjects: ['physics', 'maths'],
};

let taleem: TestApp;
beforeAll(async () => {
  taleem = await startApp();
});
afterAll(() => taleem.stop());

let count = 0;
async function join(
  role: 'teacher' | 'student',
  name: string,
  verified = true,
) {
  const browser = taleem.browser();
  browser.ip = `203.0.113.${++count}`;
  const email = `person${count}@example.com`;
  const { body } = await browser.post('/auth/sign-up', {
    name,
    email,
    password: 'a calm river at night',
    role,
  });
  const { id } = (body as { user: { id: string } }).user;
  if (verified)
    await taleem.db
      .update(users)
      .set({ emailVerified: true })
      .where(eq(users.id, id));
  return { browser, id, email };
}

/** An admin's decision, through the admin API. */
async function review(
  profileId: string,
  decision: { approve: true } | { approve: false; reason: string } = {
    approve: true,
  },
) {
  const admin = await joinAdmin(taleem);
  const { status } = decision.approve
    ? await admin.post(`/admin/teachers/${profileId}/approve`)
    : await admin.post(`/admin/teachers/${profileId}/reject`, {
        reason: decision.reason,
      });
  expect(status).toBe(200);
}

async function approvedTeacher(name: string, changes: object = {}) {
  const teacher = await join('teacher', name);
  const profileId = await approve(taleem, teacher, { ...complete, ...changes });
  return { ...teacher, profileId };
}

const names = async (query: string) => {
  const { body } = await taleem.browser().get(`/teachers?${query}`);
  return (body as { items: { name: string }[] }).items.map(({ name }) => name);
};

async function upload(browser: Browser, data: Buffer, contentType: string) {
  const { status, body } = await browser.post(
    '/me/teacher-profile/photo/uploads',
    { contentType, size: data.length },
  );
  expect(status).toBe(201);
  const link = body as {
    key: string;
    url: string;
    headers: Record<string, string>;
  };
  const { pathname, search } = new URL(link.url);
  const sent = await request(taleem.app.getHttpServer())
    .put(pathname + search)
    .set(link.headers)
    .send(data);
  return { key: link.key, sent };
}

describe('teacher profile', () => {
  it('goes from draft to approved, and is hidden from students until then', async () => {
    const { browser, id } = await join('teacher', 'أمل عثمان');
    const draft = await browser.get('/me/teacher-profile');
    const all = [
      'bio',
      'yearsExperience',
      'subjects',
      'idDocument',
      'sampleLesson',
    ];
    expect(draft.body).toMatchObject({
      status: 'draft',
      name: 'أمل عثمان',
      photo: null,
      idDocument: null,
      sampleLesson: null,
      missing: all,
    });
    const profileId = (draft.body as { id: string }).id;
    const page = `/teachers/${profileId}`;

    const early = await browser.post('/me/teacher-profile/submit');
    expect(early.status).toBe(400);
    expect(early.body).toMatchObject({
      errorCode: 'profile_incomplete',
      details: { missing: all },
    });

    const saved = await browser.send('patch', '/me/teacher-profile', complete);
    expect(saved.body).toMatchObject({
      ...complete,
      missing: ['idDocument', 'sampleLesson'],
      subjects: [{ id: 'maths' }, { id: 'physics' }],
    });
    // CAP-2: without an ID document and a sample lesson, nothing is sent.
    const noProof = await browser.post('/me/teacher-profile/submit');
    expect([noProof.status, noProof.body]).toMatchObject([
      400,
      {
        errorCode: 'profile_incomplete',
        details: { missing: ['idDocument', 'sampleLesson'] },
      },
    ]);
    expect((await browser.get('/me/teacher-profile')).body).toMatchObject({
      status: 'draft',
    });
    expect(
      (await sendIdDocument(taleem, browser, await fakeIdDocument())).body,
    ).toMatchObject({
      idDocument: { contentType: 'image/png' },
      missing: ['sampleLesson'],
    });
    const lessonId = await readyLesson(taleem, browser);
    expect(
      (
        await browser.send('put', '/me/teacher-profile/sample-lesson', {
          lessonId,
        })
      ).body,
    ).toMatchObject({
      sampleLesson: { id: lessonId, title: 'درس العينة' },
      missing: [],
    });
    expect((await taleem.browser().get(page)).status).toBe(404);

    expect(
      (await browser.post('/me/teacher-profile/submit')).body,
    ).toMatchObject({ status: 'pending' });
    expect(
      (await browser.post('/me/teacher-profile/submit')).body,
    ).toMatchObject({ errorCode: 'already_submitted' });
    expect((await taleem.browser().get(page)).status).toBe(404);

    await review(profileId);
    const open = await taleem.browser().get(page);
    expect(open.status).toBe(200);
    expect(open.body).toMatchObject({
      name: 'أمل عثمان',
      bio: BIO,
      yearsExperience: 12,
    });
    expect(JSON.stringify(open.body)).not.toContain('example.com');
    expect(JSON.stringify(open.body)).not.toContain(id);
  });

  it('shows the reason after a rejection, and can be sent again', async () => {
    const teacher = await join('teacher', 'سارة');
    const { browser } = teacher;
    const profileId = await submitted(taleem, teacher, complete);
    await review(profileId, { approve: false, reason: 'أضف اسم المدرسة' });
    expect((await browser.get('/me/teacher-profile')).body).toMatchObject({
      status: 'rejected',
      rejectionReason: 'أضف اسم المدرسة',
    });
    expect(
      (await browser.post('/me/teacher-profile/submit')).body,
    ).toMatchObject({
      status: 'pending',
      rejectionReason: null,
    });
  });

  it('keeps an approved page complete', async () => {
    const { browser, profileId } = await approvedTeacher('منى');
    const emptied = await browser.send('patch', '/me/teacher-profile', {
      subjects: [],
    });
    expect(emptied.body).toMatchObject({
      errorCode: 'profile_incomplete',
      details: { missing: ['subjects'] },
    });
    await browser.send('patch', '/me/teacher-profile', { yearsExperience: 13 });
    expect(
      (await taleem.browser().get(`/teachers/${profileId}`)).body,
    ).toMatchObject({ yearsExperience: 13 });
  });

  it('disappears when the account is suspended', async () => {
    const { id, profileId } = await approvedTeacher('موقوف');
    await taleem.db
      .update(users)
      .set({ suspendedAt: new Date() })
      .where(eq(users.id, id));
    expect((await taleem.browser().get(`/teachers/${profileId}`)).status).toBe(
      404,
    );
    expect(await names('limit=50')).not.toContain('موقوف');
  });

  it('is for teachers with a verified email', async () => {
    const student = await join('student', 'عمر');
    expect((await student.browser.get('/me/teacher-profile')).status).toBe(403);
    expect((await taleem.browser().get('/me/teacher-profile')).status).toBe(
      401,
    );
    const unverified = await join('teacher', 'جديد', false);
    await unverified.browser.send('patch', '/me/teacher-profile', complete);
    for (const call of [
      unverified.browser.post('/me/teacher-profile/submit'),
      unverified.browser.post('/me/teacher-profile/photo/uploads', {
        contentType: 'image/png',
        size: 10,
      }),
    ]) {
      const { status, body } = await call;
      expect(status).toBe(403);
      expect(body).toMatchObject({ errorCode: 'email_unverified' });
    }
  });

  it('refuses unknown subjects, long texts and negative years', async () => {
    const { browser } = await join('teacher', 'خالد');
    for (const body of [
      { subjects: ['magic'] },
      { bio: 'ا'.repeat(1501) },
      { yearsExperience: -1 },
      { status: 'approved' },
      {},
    ])
      expect(
        (await browser.send('patch', '/me/teacher-profile', body)).status,
      ).toBe(400);
  });
});

describe('photo', () => {
  it('publishes small copies without the hidden location, and replaces old ones', async () => {
    const { browser } = await join('teacher', 'مصورة');
    const original = await sharp({
      create: { width: 900, height: 600, channels: 3, background: '#2b7a61' },
    })
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '15/1 30/1 0/1' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const { key, sent } = await upload(browser, original, 'image/jpeg');
    expect(sent.status).toBeLessThan(300);
    const first = await browser.send('put', '/me/teacher-profile/photo', {
      key,
    });
    expect(first.status).toBe(200);
    const photo = (first.body as { photo: Record<string, string> }).photo;
    for (const [size, width] of [
      ['small', 96],
      ['medium', 256],
      ['large', 512],
    ] as const) {
      const file = await request(taleem.app.getHttpServer())
        .get(new URL(photo[size]).pathname)
        .buffer(true);
      expect(file.status).toBe(200);
      expect(file.headers['content-type']).toBe('image/webp');
      expect(file.headers['cache-control']).toContain('immutable');
      const made = await sharp(file.body as Buffer).metadata();
      expect([made.width, made.height, made.exif]).toEqual([
        width,
        width,
        undefined,
      ]);
    }
    const kept = await readdir(`${taleem.files}/originals`, {
      recursive: true,
      withFileTypes: true,
    });
    expect(kept.filter((entry) => entry.isFile())).toEqual([]);

    // The same upload can't be used twice; a new photo removes the old files.
    expect(
      (await browser.send('put', '/me/teacher-profile/photo', { key })).body,
    ).toMatchObject({ errorCode: 'invalid_photo' });
    const next = await upload(browser, original, 'image/jpeg');
    await browser.send('put', '/me/teacher-profile/photo', { key: next.key });
    expect(
      (
        await request(taleem.app.getHttpServer()).get(
          new URL(photo.small).pathname,
        )
      ).status,
    ).toBe(404);
    expect(
      (await browser.send('delete', '/me/teacher-profile/photo')).body,
    ).toMatchObject({ photo: null });
  });

  it('refuses files that are not photos, other sizes and other people’s uploads', async () => {
    const { browser } = await join('teacher', 'أولى');
    const other = await join('teacher', 'ثانية');
    const page = Buffer.from('<html><script>alert(1)</script></html>');
    const fake = await upload(browser, page, 'image/png');
    expect(
      (
        await browser.send('put', '/me/teacher-profile/photo', {
          key: fake.key,
        })
      ).body,
    ).toMatchObject({ errorCode: 'invalid_photo' });

    const png = await sharp({
      create: { width: 20, height: 20, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const mine = await upload(browser, png, 'image/png');
    expect(
      (
        await other.browser.send('put', '/me/teacher-profile/photo', {
          key: mine.key,
        })
      ).body,
    ).toMatchObject({ errorCode: 'invalid_photo' });
    expect(
      (
        await browser.send('put', '/me/teacher-profile/photo', {
          key: mine.key,
        })
      ).status,
    ).toBe(200);

    for (const body of [
      { contentType: 'image/svg+xml', size: 100 },
      { contentType: 'image/png', size: 10 * 1024 * 1024 + 1 },
    ])
      expect(
        (await browser.post('/me/teacher-profile/photo/uploads', body)).status,
      ).toBe(400);

    const { body } = await browser.post('/me/teacher-profile/photo/uploads', {
      contentType: 'image/png',
      size: 10,
    });
    const { pathname, search } = new URL((body as { url: string }).url);
    const larger = await request(taleem.app.getHttpServer())
      .put(pathname + search)
      .set('Content-Type', 'image/png')
      .send(png);
    expect(larger.status).toBe(403);
  });
});

describe('search', () => {
  beforeAll(async () => {
    await approvedTeacher('أحمد فاطمة الطيّب', { subjects: ['chemistry'] });
    await approvedTeacher('Huda Ali', { subjects: ['chemistry', 'biology'] });
    await approvedTeacher('100% نجاح', { subjects: ['history'] });
  });

  it('lists the subjects in both languages', async () => {
    const { body } = await taleem.browser().get('/subjects');
    expect((body as { items: unknown[] }).items).toContainEqual({
      id: 'physics',
      name: { ar: 'الفيزياء', en: 'Physics' },
    });
  });

  it('finds teachers however the Arabic name is spelled', async () => {
    for (const q of ['احمد', 'أحمد فاطمه', 'الطيب احمد', 'أَحْمَد'])
      expect(await names(`q=${encodeURIComponent(q)}`)).toEqual([
        'أحمد فاطمة الطيّب',
      ]);
    expect(await names('q=HUDA')).toEqual(['Huda Ali']);
    expect(await names('q=nobody')).toEqual([]);
    expect(await names('q=%25')).toEqual(['100% نجاح']);
    expect(await names('q=_')).toEqual([]);
  });

  it('finds teachers by subject, by name of the subject, and both together', async () => {
    const both = ['Huda Ali', 'أحمد فاطمة الطيّب'];
    expect(await names('subject=chemistry')).toEqual(both);
    expect(await names(`q=${encodeURIComponent('كيمياء')}`)).toEqual(both);
    expect(await names('q=chemistry')).toEqual(both);
    expect(await names('q=huda&subject=chemistry')).toEqual(['Huda Ali']);
    expect(await names('q=huda&subject=history')).toEqual([]);
  });

  it('goes page by page', async () => {
    const browser = taleem.browser();
    const first = (await browser.get('/teachers?subject=chemistry&limit=1'))
      .body as { items: { name: string }[]; nextCursor: string };
    expect(first.items.map(({ name }) => name)).toEqual(['Huda Ali']);
    const second = (
      await browser.get(
        `/teachers?subject=chemistry&limit=1&cursor=${first.nextCursor}`,
      )
    ).body as typeof first;
    expect(second.items.map(({ name }) => name)).toEqual(['أحمد فاطمة الطيّب']);
    expect(second.nextCursor).toBeNull();
  });
});
