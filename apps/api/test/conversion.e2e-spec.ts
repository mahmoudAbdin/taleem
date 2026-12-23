import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join as path } from 'node:path';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import type { MyCourse, Play, Upload } from '../src/courses/course.schemas.js';
import { type Browser, startApp, type TestApp } from './support/app.js';
import { join } from './support/people.js';

/**
 * Real recordings through the real worker. Needs FFmpeg, so it runs in the worker's container:
 *   docker compose -f docker-compose.dev.yml exec worker npm run test:e2e -- conversion
 */
const ffmpeg = (...args: string[]) =>
  spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {
    encoding: 'utf8',
  });
const hasFfmpeg = !ffmpeg('-version').error;

describe.skipIf(!hasFfmpeg)('conversion', () => {
  let taleem: TestApp;
  let worker: INestApplicationContext;
  let browser: Browser;
  let courseId: string;
  beforeAll(async () => {
    taleem = await startApp();
    const { WorkerModule } = await import('../src/media/worker.module.js');
    worker = await NestFactory.createApplicationContext(WorkerModule, {
      logger: ['error'],
    });
    browser = (await join(taleem, 'teacher', 'معلم')).browser;
    const { body } = await browser.post('/me/courses', {
      title: 'التجارب',
      subject: 'physics',
    });
    courseId = (body as MyCourse).id;
  });
  afterAll(async () => {
    await worker?.close();
    await taleem?.stop();
  });

  const tone = ['-f', 'lavfi', '-i', 'sine=frequency=300:duration=21'];
  const board = (size: string) => [
    '-f',
    'lavfi',
    '-i',
    `testsrc2=size=${size}:rate=30:duration=21`,
  ];
  async function make(name: string, ...args: string[]) {
    const file = path(taleem.files, name);
    const { status, stderr } = ffmpeg(...args, file);
    expect(stderr).toBe('');
    expect(status).toBe(0);
    return readFile(file);
  }

  /** Uploads a file, waits for the worker and returns the finished lesson. */
  async function lessonFrom(data: Buffer, name: string, type: string) {
    const created = await browser.post(`/me/courses/${courseId}/lessons`, {
      title: name,
      file: { name, type, size: data.length },
    });
    const { lesson, upload } = created.body as {
      lesson: { id: string };
      upload: Upload;
    };
    if (upload.mode !== 'single') throw new Error('expected one request');
    const { pathname, search } = new URL(upload.url);
    await request(taleem.app.getHttpServer())
      .put(pathname + search)
      .set(upload.headers)
      .send(data);
    await browser.post(`/me/lessons/${lesson.id}/upload/complete`);
    for (let i = 0; i < 300; i++) {
      const { body } = await browser.get(`/me/courses/${courseId}`);
      const found = (body as MyCourse).lessons.find(
        ({ id }) => id === lesson.id,
      )!;
      if (found.state !== 'processing') return found;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error('The worker did not finish');
  }
  const get = (url: string) =>
    request(taleem.app.getHttpServer()).get(new URL(url).pathname).buffer();
  const play = async (id: string) =>
    (await browser.post(`/lessons/${id}/play`)).body as Play;

  it('turns a video into sound only, a light and a clear picture', async () => {
    const data = await make(
      'video.mp4',
      ...board('1280x720'),
      ...tone,
      '-metadata',
      'location=+15.5007+032.5599/',
      '-c:a',
      'aac',
      '-preset',
      'ultrafast',
    );
    const lesson = await lessonFrom(data, 'video.mp4', 'video/mp4');
    expect(lesson).toMatchObject({
      state: 'ready',
      kind: 'video',
      durationSeconds: 21,
    });
    const links = await play(lesson.id);
    const audio = await get(links.audio);
    expect(audio.headers['content-type']).toContain('mpegurl');
    // 10-second pieces, each found next to the playlist.
    expect(audio.text.match(/#EXTINF/g)).toHaveLength(3);
    expect(audio.text).toMatch(/EXTINF:10\.\d+/);
    const base = links.audio.replace(/audio\.m3u8$/, '');
    for (const [, file] of audio.text.matchAll(/^(audio-\d+\.m4s)$/gm))
      expect((await get(base + file)).status).toBe(200);
    expect((await get(links.light!)).text).toContain('light-start.mp4');
    expect((await get(links.clear!)).text).toMatch(/v360\.m3u8[^]*v480\.m3u8/);

    // What a player sees: sizes, codecs, and no place left in the file.
    const probe = (name: string) => {
      const [folder] = new URL(base).pathname.split('/').slice(-2);
      const { stdout } = spawnSync(
        'ffprobe',
        [
          '-loglevel',
          'error',
          '-show_streams',
          '-show_format',
          '-of',
          'json',
          path(taleem.files, 'lessons', folder, name),
        ],
        { encoding: 'utf8' },
      );
      expect(stdout).not.toContain('+15.5007');
      return (
        JSON.parse(stdout) as {
          streams: { codec_name: string; height?: number; channels?: number }[];
        }
      ).streams;
    };
    expect(probe('light.m3u8')).toMatchObject([
      { codec_name: 'h264', height: 240 },
      { codec_name: 'aac', channels: 1 },
    ]);
    expect(probe('v480.m3u8')[0].height).toBe(480);
    expect(probe('audio.m3u8')).toHaveLength(1);
  }, 90_000);

  it('converts sound, and never enlarges a small picture', async () => {
    const [mp3, webm] = [
      await make('sound.mp3', ...tone),
      await make(
        'small.webm',
        ...board('320x240'),
        ...tone,
        '-deadline',
        'realtime',
        '-cpu-used',
        '8',
      ),
    ];
    const sound = await lessonFrom(mp3, 'sound.mp3', 'audio/mpeg');
    expect(sound).toMatchObject({ state: 'ready', kind: 'audio' });
    expect(await play(sound.id)).toMatchObject({ light: null, clear: null });
    // Sent as sound by mistake: the contents decide.
    const small = await lessonFrom(webm, 'small.webm', 'audio/mp4');
    expect(small).toMatchObject({ state: 'ready', kind: 'video' });
    const links = await play(small.id);
    expect(links.light).not.toBeNull();
    expect(links.clear).toBeNull();
  }, 90_000);

  it('refuses files that are no lesson, and says why', async () => {
    const silent = await make(
      'silent.mp4',
      ...board('320x240'),
      '-preset',
      'ultrafast',
    );
    const secret = path(taleem.files, 'secret.txt');
    await writeFile(secret, 'secret');
    const playlist = `#EXTM3U\n#EXT-X-TARGETDURATION:9\n#EXTINF:9,\nfile://${secret}\n#EXT-X-ENDLIST\n`;
    for (const [data, name, type, failure] of [
      [silent, 'silent.mp4', 'video/mp4', 'no_sound'],
      [Buffer.from('not a video'), 'text.mp4', 'video/mp4', 'not_media'],
      [Buffer.from(playlist), 'list.mp4', 'video/mp4', 'not_media'],
    ] as const)
      expect(await lessonFrom(data, name, type)).toMatchObject({
        state: 'failed',
        failure,
      });
  }, 60_000);

  it('deletes every file with the lesson', async () => {
    const data = await make('gone.mp3', ...tone);
    const lesson = await lessonFrom(data, 'gone.mp3', 'audio/mpeg');
    const folders = () => readdir(path(taleem.files, 'lessons'));
    const before = (await folders()).length;
    await browser.send('delete', `/me/lessons/${lesson.id}`);
    await vi.waitFor(
      async () => expect((await folders()).length).toBeLessThan(before),
      10_000,
    );
  }, 60_000);
});
