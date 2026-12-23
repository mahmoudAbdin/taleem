import { randomBytes } from 'node:crypto';
import type { MyCourse, Upload } from '../src/courses/course.schemas.js';
import { startApp, type TestApp } from './support/app.js';
import { join } from './support/people.js';

/**
 * Uploads as in production, against any S3-compatible storage. Skipped unless it is given one:
 *   docker run --rm -d --name taleem-s3 -p 127.0.0.1:5555:5000 motoserver/moto
 *   S3_TEST_ENDPOINT=http://127.0.0.1:5555 npm run test:e2e -w apps/api -- upload-in-parts
 */
const endpoint = process.env.S3_TEST_ENDPOINT;
const PART = 10 * 1024 * 1024;

describe.skipIf(!endpoint)('upload in parts', () => {
  let taleem: TestApp;
  beforeAll(async () => {
    const buckets = ['originals', 'images', 'lessons'];
    for (const bucket of buckets)
      await fetch(`${endpoint}/taleem-${bucket}`, { method: 'PUT' });
    Object.assign(process.env, {
      STORAGE_DRIVER: 'r2',
      R2_ENDPOINT: endpoint,
      R2_ACCESS_KEY_ID: 'test',
      R2_SECRET_ACCESS_KEY: 'test',
      R2_BUCKET_ORIGINALS: 'taleem-originals',
      R2_BUCKET_IMAGES: 'taleem-images',
      R2_BUCKET_LESSONS: 'taleem-lessons',
      IMAGES_BASE_URL: 'https://images.example.com',
      MEDIA_BASE_URL: 'https://media.example.com',
    });
    taleem = await startApp();
  });
  afterAll(() => taleem?.stop());

  it('continues where it stopped', async () => {
    const { browser } = await join(taleem, 'teacher', 'معلم');
    const course = (
      await browser.post('/me/courses', { title: 'دورة', subject: 'physics' })
    ).body as MyCourse;
    const data = randomBytes(2 * PART + 12_345);
    const file = { name: 'a.mp4', type: 'video/mp4', size: data.length };
    const created = await browser.post(`/me/courses/${course.id}/lessons`, {
      title: 'درس',
      file,
    });
    const { lesson, upload } = created.body as {
      lesson: { id: string };
      upload: Upload;
    };
    expect(upload).toEqual({
      mode: 'parts',
      partSize: PART,
      partCount: 3,
      done: [],
    });
    const path = `/me/lessons/${lesson.id}/upload`;
    const send = async (...numbers: number[]) => {
      const { body } = await browser.post(`${path}/parts`, { numbers });
      for (const { number, url, headers } of (
        body as {
          items: {
            number: number;
            url: string;
            headers: Record<string, string>;
          }[];
        }
      ).items) {
        const sent = await fetch(url, {
          method: 'PUT',
          headers,
          body: data.subarray((number - 1) * PART, number * PART),
        });
        expect(sent.status).toBe(200);
      }
    };
    await send(1, 3);
    const early = await browser.post(`${path}/complete`);
    expect(early.body).toMatchObject({ errorCode: 'upload_incomplete' });
    expect((await browser.post(`${path}/parts`, { numbers: [4] })).status).toBe(
      400,
    );
    const again = await browser.post(path, file);
    expect(again.body).toMatchObject({ upload: { done: [1, 3] } });
    await send(2);
    const done = await browser.post(`${path}/complete`);
    expect(done.body).toMatchObject({ state: 'processing' });
    expect(
      (await browser.post(`${path}/parts`, { numbers: [1] })).body,
    ).toMatchObject({ errorCode: 'upload_closed' });
  });
});
