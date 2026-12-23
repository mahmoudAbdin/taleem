import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import { subjectSchema } from './subject.schemas.js';
import { SubjectsService } from './subjects.service.js';

@ApiTags('Subjects')
@Public()
@Controller('subjects')
export class SubjectsController {
  constructor(private readonly subjects: SubjectsService) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=60')
  @ApiOperation({ summary: 'Subjects to pick or filter by, in order' })
  @ApiResponse({
    status: 200,
    schema: responseSchema(z.object({ items: z.array(subjectSchema) })),
  })
  async list() {
    return { items: await this.subjects.offered() };
  }
}
