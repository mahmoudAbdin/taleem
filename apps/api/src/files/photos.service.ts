import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  detectContentType,
  InjectDisk,
  StorageDisk,
  StorageFileNotFoundError,
} from '@nestjs/storage';
import sharp from 'sharp';
import { z } from 'zod';
import { apiError } from '../common/api-error.js';
import { IMAGES, ORIGINALS } from './storage.js';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
/** Width and height of each copy. */
const SHAPES = {
  photos: { small: [96, 96], medium: [256, 256], large: [512, 512] },
  covers: { small: [400, 225], large: [800, 450] },
} as const;
type Shape = keyof typeof SHAPES;
/** Stops small files that unpack into enormous pictures. Covers phone cameras up to 100 megapixels. */
const MAX_PIXELS = 100_000_000;

export const photoSchema = z.object({
  small: z.url(),
  medium: z.url(),
  large: z.url(),
});
export const coverSchema = z.object({ small: z.url(), large: z.url() });
export const photoUploadSchema = z.object({
  contentType: z.enum(PHOTO_TYPES),
  size: z.number().int().min(1).max(MAX_PHOTO_BYTES),
});
export const photoUploadResponse = z.object({
  /** Send this back when the file has been uploaded. */
  key: z.string(),
  url: z.string(),
  method: z.string(),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
});

const invalidPhoto = () =>
  apiError(400, 'invalid_photo', 'Not a JPG, PNG or WebP photo we can read');

/** Photos of teachers and covers of courses: uploaded to a private area, then published as small, cleaned copies. */
@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

  constructor(
    @InjectDisk(ORIGINALS) private readonly originals: StorageDisk,
    @InjectDisk(IMAGES) private readonly images: StorageDisk,
  ) {}

  /** A link that accepts exactly the announced file for 10 minutes. */
  async createUpload(
    ownerId: string,
    { contentType, size }: z.infer<typeof photoUploadSchema>,
  ): Promise<z.infer<typeof photoUploadResponse>> {
    const key = `${incoming(ownerId)}${randomUUID()}`;
    const { url, method, headers, expiresAt } =
      await this.originals.signedUpload(key, {
        contentType,
        contentLength: size,
        expiresIn: '10m',
      });
    return {
      key,
      url,
      method,
      headers,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  /** Checks an uploaded file and publishes its copies. Returns the new photo's id. */
  async publish(
    ownerId: string,
    key: string,
    shape: Shape = 'photos',
  ): Promise<string> {
    const prefix = incoming(ownerId);
    // Only a file this person uploaded: a key could otherwise name anybody's file.
    if (
      !key.startsWith(prefix) ||
      !z.uuid().safeParse(key.slice(prefix.length)).success
    )
      throw invalidPhoto();
    try {
      if ((await this.originals.stat(key)).size > MAX_PHOTO_BYTES)
        throw invalidPhoto();
      const copies = await this.copies(
        await this.originals.getBuffer(key),
        shape,
      );
      const id = randomUUID();
      await Promise.all(
        copies.map(([width, data]) =>
          this.images.put(file(shape, id, width), data, {
            contentType: 'image/webp',
            cacheControl: 'public, max-age=31536000, immutable',
          }),
        ),
      );
      return id;
    } catch (error) {
      if (error instanceof StorageFileNotFoundError) throw invalidPhoto();
      throw error;
    } finally {
      // The original may hold the place where it was taken. It is never kept.
      await this.originals.delete(key).catch(() => undefined);
    }
  }

  urls(id: string | null): z.infer<typeof photoSchema> | null {
    if (!id) return null;
    const { small, medium, large } = SHAPES.photos;
    return {
      small: this.images.url(file('photos', id, small[0])),
      medium: this.images.url(file('photos', id, medium[0])),
      large: this.images.url(file('photos', id, large[0])),
    };
  }

  coverUrls(id: string | null): z.infer<typeof coverSchema> | null {
    if (!id) return null;
    const { small, large } = SHAPES.covers;
    return {
      small: this.images.url(file('covers', id, small[0])),
      large: this.images.url(file('covers', id, large[0])),
    };
  }

  /** The photo is already replaced or gone from its page, so a failure here is only untidy. */
  async remove(id: string | null, shape: Shape = 'photos'): Promise<void> {
    if (!id) return;
    await this.images
      .delete(
        Object.values(SHAPES[shape]).map(([width]) => file(shape, id, width)),
      )
      .catch((error: Error) =>
        this.logger.warn(`Old photo not deleted: ${error.message}`),
      );
  }

  /** Writing a new picture drops everything hidden in the old one, such as its location. */
  private async copies(data: Buffer, shape: Shape) {
    const type = detectContentType(data);
    if (!PHOTO_TYPES.some((allowed) => allowed === type)) throw invalidPhoto();
    try {
      return await Promise.all(
        Object.values(SHAPES[shape]).map(
          async ([width, height]) =>
            [
              width,
              await sharp(data, { limitInputPixels: MAX_PIXELS })
                .rotate() // as the camera was held
                .resize(width, height, { position: 'attention' })
                .webp({ quality: 78 })
                .toBuffer(),
            ] as const,
        ),
      );
    } catch {
      throw invalidPhoto();
    }
  }
}

const incoming = (ownerId: string) => `incoming/photos/${ownerId}/`;
const file = (shape: Shape, id: string, width: number) =>
  `${shape}/${id}/${width}.webp`;
