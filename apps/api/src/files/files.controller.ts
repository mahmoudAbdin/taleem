import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  InjectDisk,
  receiveSignedUpload,
  serveFile,
  StorageDisk,
} from '@nestjs/storage';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { IMAGES, ORIGINALS } from './storage.js';

/** Stands in for R2 in development. With R2, links point there and these routes answer 404. */
@ApiExcludeController()
@Public()
@Controller('files')
export class FilesController {
  constructor(
    @InjectDisk(ORIGINALS) private readonly originals: StorageDisk,
    @InjectDisk(IMAGES) private readonly images: StorageDisk,
  ) {}

  /** The link itself says who may upload, what and until when. */
  @Put(ORIGINALS)
  upload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (env().STORAGE_DRIVER !== 'local') throw new NotFoundException();
    return receiveSignedUpload(this.originals, { req, res });
  }

  @Get(`${IMAGES}/:folder/:id/:file`)
  image(
    @Param() { folder, id, file }: { folder: string; id: string; file: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (env().STORAGE_DRIVER !== 'local') throw new NotFoundException();
    return serveFile(this.images, `${folder}/${id}/${file}`, {
      req,
      res,
      disposition: 'inline',
    });
  }
}
