import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { LessonFailure, LessonVersion } from '../database/schema.js';

export const MAX_SECONDS = 6 * 3600;
/** Longer pieces mean fewer requests on a slow connection. */
const PIECE_SECONDS = 10;

/** The file can't become a lesson, however often we try. */
export class UnusableFile extends Error {
  constructor(readonly failure: LessonFailure) {
    super(failure);
  }
}

export interface Converted {
  kind: 'audio' | 'video';
  versions: LessonVersion[];
  durationSeconds: number;
}

/**
 * Only real recordings are opened, and only from this disk. Without this, a "video" that is really a
 * playlist could make FFmpeg read other files or addresses.
 */
const SAFE_INPUT = [
  '-protocol_whitelist',
  'file',
  '-format_whitelist',
  'mov,matroska,webm,mp3,wav',
];

/** The picture sizes. Rates in kbps; together with the sound they give the totals of ADR 0014. */
const PICTURES = [
  { name: 'light', height: 240, video: 118, audio: 32, fps: 15 },
  { name: 'v360', height: 360, video: 252, audio: 48, fps: 25 },
  { name: 'v480', height: 480, video: 452, audio: 48, fps: 25 },
] as const;
type Picture = (typeof PICTURES)[number];

/** Converts a recording into HLS files inside `out`. */
export async function convert(input: string, out: string): Promise<Converted> {
  const { durationSeconds, height } = await inspect(input);
  const pictures = PICTURES.filter(
    // Never larger than the recording, except that there is always one picture.
    (picture) =>
      height && (picture.name === 'light' || height >= picture.height),
  );
  await run('ffmpeg', [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    ...SAFE_INPUT,
    '-i',
    input,
    ...audioOnly(out),
    ...pictures.flatMap((picture) => withPicture(picture, out)),
  ]);
  const clear = pictures.filter(({ name }) => name !== 'light');
  if (clear.length) await writeFile(join(out, 'clear.m3u8'), choices(clear));
  return {
    kind: height ? 'video' : 'audio',
    versions: [
      'audio',
      ...(height ? (['light'] as const) : []),
      ...(clear.length ? (['clear'] as const) : []),
    ],
    durationSeconds: Math.max(1, Math.round(durationSeconds)),
  };
}

const probeSchema = z.object({
  format: z.object({ duration: z.coerce.number().positive() }),
  streams: z.array(
    z.object({
      codec_type: z.string().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      disposition: z.object({ attached_pic: z.number() }).partial().optional(),
    }),
  ),
});

async function inspect(input: string) {
  let probe: z.infer<typeof probeSchema>;
  try {
    const json = await run('ffprobe', [
      '-loglevel',
      'error',
      ...SAFE_INPUT,
      '-show_format',
      '-show_streams',
      '-of',
      'json',
      input,
    ]);
    probe = probeSchema.parse(JSON.parse(json));
  } catch (error) {
    // Without FFmpeg, or when it is stopped, the file is not to blame.
    if (error instanceof ToolMissing) throw error;
    throw new UnusableFile('not_media');
  }
  if (!probe.streams.some(({ codec_type }) => codec_type === 'audio'))
    throw new UnusableFile('no_sound');
  if (probe.format.duration > MAX_SECONDS) throw new UnusableFile('too_long');
  const picture = probe.streams.find(
    ({ codec_type, disposition }) =>
      codec_type === 'video' && !disposition?.attached_pic, // not the cover of a song
  );
  return {
    durationSeconds: probe.format.duration,
    // The shorter side: phones also record upright.
    height: picture && Math.min(picture.width ?? 0, picture.height ?? 0),
  };
}

/** One loudness for every lesson, in mono: a teacher talking needs no stereo. */
const sound = (kbps: number) => [
  '-af',
  'loudnorm=I=-16:TP=-1.5:LRA=11',
  '-ac',
  '1',
  '-ar',
  '24000',
  '-c:a',
  'aac',
  '-b:a',
  `${kbps}k`,
];

const pieces = (name: string, out: string) => [
  '-map_metadata',
  '-1', // no camera model or place
  '-f',
  'hls',
  '-hls_time',
  String(PIECE_SECONDS),
  '-hls_playlist_type',
  'vod',
  '-hls_segment_type',
  'fmp4',
  '-hls_fmp4_init_filename',
  `${name}-start.mp4`,
  '-hls_segment_filename',
  join(out, `${name}-%05d.m4s`),
  join(out, `${name}.m3u8`),
];

const audioOnly = (out: string) => [
  '-map',
  '0:a:0',
  ...sound(32),
  ...pieces('audio', out),
];

const withPicture = (
  { name, height, video, audio, fps }: Picture,
  out: string,
) => [
  '-map',
  '0:V:0',
  '-map',
  '0:a:0',
  '-vf',
  // The shorter side gets this many lines. Never more pictures a second than the recording has.
  `fps='min(${fps},source_fps)',scale=w='if(gte(iw,ih),-2,${height})':h='if(gte(iw,ih),${height},-2)',format=yuv420p`,
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-profile:v',
  'main',
  '-b:v',
  `${video}k`,
  '-maxrate',
  `${Math.round(video * 1.2)}k`,
  '-bufsize',
  `${video * 4}k`,
  '-force_key_frames',
  `expr:gte(t,n_forced*${PIECE_SECONDS})`,
  '-sc_threshold',
  '0',
  '-g',
  String(fps * PIECE_SECONDS),
  ...sound(audio),
  ...pieces(name, out),
];

/** The list the player picks from as the connection changes. */
const choices = (pictures: readonly Picture[]) =>
  [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    ...pictures.flatMap(({ name, video, audio }) => [
      `#EXT-X-STREAM-INF:BANDWIDTH=${Math.round((video * 1.2 + audio) * 1100)},AVERAGE-BANDWIDTH=${(video + audio) * 1000}`,
      `${name}.m3u8`,
    ]),
    '',
  ].join('\n');

class ToolMissing extends Error {}

/** Runs a program with none of our settings in its environment. */
function run(program: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      env: { PATH: process.env.PATH },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let problems = '';
    child.stdout.on('data', (data: Buffer) => (output += data.toString()));
    child.stderr.on(
      'data',
      (data: Buffer) => (problems = (problems + data.toString()).slice(-2000)),
    );
    child.on('error', (error) => reject(new ToolMissing(error.message)));
    child.on('close', (code, signal) => {
      if (code === 0) resolve(output);
      else if (signal) reject(new ToolMissing(`${program} stopped: ${signal}`));
      else reject(new Error(`${program} failed: ${problems.trim()}`));
    });
  });
}
