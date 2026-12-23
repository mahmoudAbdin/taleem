import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  detectContentType,
  InjectDisk,
  StorageDisk,
  StorageFileNotFoundError,
} from '@nestjs/storage';
import { z } from 'zod';
import { apiError } from '../common/api-error.js';
import { IDENTITY } from '../files/storage.js';
import { ID_DOCUMENT_TYPES, MAX_ID_DOCUMENT_BYTES } from './teacher.schemas.js';

/** What a browser may call the file. HEIF is the family HEIC belongs to. */
const ANNOUNCED = [...ID_DOCUMENT_TYPES, 'image/heif'] as const;
export const VIEW_SECONDS = 5 * 60;
/** Files no profile names are deleted after this long. */
const OLD_HOURS = 24;

const invalid = () =>
  apiError(400, 'invalid_id_document', 'Not a JPG, PNG, HEIC or PDF file');
const tooLarge = () =>
  apiError(400, 'id_document_too_large', 'The file is larger than 10 MB');

/**
 * Teachers' ID documents, the most sensitive files in Taleem (media design §6). They stay as they
 * were sent (sharp cannot read HEIC), in the private `identity` area. Keys and contents never go
 * into logs.
 */
@Injectable()
export class IdDocumentsService {
  private readonly logger = new Logger(IdDocumentsService.name);

  constructor(@InjectDisk(IDENTITY) private readonly disk: StorageDisk) {}

  /** A link that accepts exactly the announced file for 10 minutes. */
  async createUpload(
    userId: string,
    { contentType, size }: { contentType: string; size: number },
  ) {
    if (!ANNOUNCED.some((type) => type === contentType)) throw invalid();
    if (size > MAX_ID_DOCUMENT_BYTES) throw tooLarge();
    const key = `${incoming(userId)}${randomUUID()}`;
    const { url, method, headers, expiresAt } = await this.disk.signedUpload(
      key,
      { contentType, contentLength: size, expiresIn: '10m' },
    );
    return {
      key,
      url,
      method,
      headers,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  /**
   * Checks an uploaded file by its bytes and keeps it under the profile. Returns its new key and
   * real type. A refused file is deleted.
   */
  async keep(
    userId: string,
    profileId: string,
    key: string,
  ): Promise<{ key: string; contentType: string }> {
    const prefix = incoming(userId);
    // Only a file this person uploaded: a key could otherwise name anybody's file.
    if (
      !key.startsWith(prefix) ||
      !z.uuid().safeParse(key.slice(prefix.length)).success
    )
      throw invalid();
    try {
      if ((await this.disk.stat(key)).size > MAX_ID_DOCUMENT_BYTES)
        throw tooLarge();
      const contentType = detectContentType(await this.disk.getBuffer(key));
      if (!ID_DOCUMENT_TYPES.some((type) => type === contentType))
        throw invalid();
      const kept = `documents/${profileId}/${randomUUID()}`;
      await this.disk.move(key, kept);
      return { key: kept, contentType: contentType! };
    } catch (error) {
      await this.disk.delete(key).catch(() => undefined);
      if (error instanceof StorageFileNotFoundError) throw invalid();
      throw error;
    }
  }

  /** A link that opens the file for 5 minutes, in the browser when its type allows. */
  async viewLink(key: string) {
    const url = await this.disk.signedUrl(key, {
      expiresIn: VIEW_SECONDS * 1000,
      disposition: 'inline',
    });
    return {
      url,
      expiresAt: new Date(Date.now() + VIEW_SECONDS * 1000).toISOString(),
    };
  }

  async delete(key: string | null): Promise<void> {
    if (!key) return;
    await this.disk.delete(key);
  }

  /**
   * Files under `prefix` older than a day that `keep` does not return: uploads never used
   * (`incoming/`), and documents no profile names any more (`documents/`). R2 has a rule for
   * `incoming/`, but this works on both drivers.
   */
  async deleteOld(
    prefix: string,
    keep: (keys: string[]) => Promise<Set<string>>,
  ): Promise<number> {
    const before = Date.now() - OLD_HOURS * 3600_000;
    let deleted = 0;
    let cursor: string | undefined;
    do {
      const page = await this.disk.list({ prefix, cursor });
      const old = page.entries
        .filter(({ lastModified }) => lastModified.getTime() < before)
        .map(({ key }) => key);
      const kept = await keep(old);
      const gone = old.filter((key) => !kept.has(key));
      if (gone.length) await this.disk.delete(gone);
      deleted += gone.length;
      cursor = page.cursor;
    } while (cursor);
    if (deleted) this.logger.log(`Deleted ${deleted} unused ID files`);
    return deleted;
  }
}

const incoming = (userId: string) => `incoming/${userId}/`;
