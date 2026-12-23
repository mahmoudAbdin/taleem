import {
  Controller,
  Get,
  NotFoundException,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  InjectDisk,
  receiveSignedUpload,
  serveSignedUrl,
  StorageDisk,
} from '@nestjs/storage';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { IDENTITY } from '../files/storage.js';

/**
 * Stands in for the private R2 bucket in development. Only signed links open it: an upload link
 * for 10 minutes, a view link given to an admin for 5. With R2 these routes answer 404.
 */
@ApiExcludeController()
@Public()
@Controller('identity-files')
export class IdentityFilesController {
  constructor(@InjectDisk(IDENTITY) private readonly identity: StorageDisk) {}

  @Put()
  upload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (env().STORAGE_DRIVER !== 'local') throw new NotFoundException();
    return receiveSignedUpload(this.identity, { req, res });
  }

  @Get()
  view(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (env().STORAGE_DRIVER !== 'local') throw new NotFoundException();
    return serveSignedUrl(this.identity, {
      req,
      res,
      cacheControl: 'private, no-store',
    });
  }
}
