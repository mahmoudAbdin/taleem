import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDisk, serveFile, StorageDisk } from '@nestjs/storage';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { LESSONS } from '../files/storage.js';
import { tokenOpens } from './media-token.js';

/** Stands in for the delivery Worker in development (apps/delivery). Lessons never pass here in production. */
@ApiExcludeController()
@Public()
@Controller('media')
export class MediaController {
  constructor(@InjectDisk(LESSONS) private readonly lessons: StorageDisk) {}

  @Get(':token/:id/:file')
  file(
    @Param() { token, id, file }: { token: string; id: string; file: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (env().STORAGE_DRIVER !== 'local') throw new NotFoundException();
    if (!tokenOpens(token, id)) throw new ForbiddenException();
    if (!/^[a-z0-9-]+\.(m3u8|mp4|m4s)$/.test(file))
      throw new NotFoundException();
    return serveFile(this.lessons, `${id}/${file}`, {
      req,
      res,
      disposition: 'inline',
    });
  }
}
