import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import {
  type Search,
  searchSchema,
  teacherCardSchema,
  teacherSchema,
} from './teacher.schemas.js';
import { TeachersService } from './teachers.service.js';

@ApiTags('Teachers')
@Public()
@Controller()
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get('teachers')
  @ApiOperation({
    summary: 'Search approved teachers by name and subject, newest first',
  })
  @ApiQuery({ name: 'q', required: false, description: 'Name or subject' })
  @ApiQuery({ name: 'subject', required: false, description: 'A subject id' })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: { type: 'integer', default: 20, maximum: 50 },
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: '`nextCursor` of the page before',
  })
  @ApiResponse({
    status: 200,
    schema: responseSchema(
      z.object({
        items: z.array(teacherCardSchema),
        nextCursor: z.uuid().nullable(),
      }),
    ),
  })
  search(@Query({ schema: searchSchema }) search: Search) {
    return this.teachers.search(search);
  }

  @Get('teachers/:id')
  @ApiOperation({ summary: "An approved teacher's page" })
  @ApiResponse({ status: 200, schema: responseSchema(teacherSchema) })
  @ApiResponse({ status: 404, description: 'No such teacher, or not approved' })
  get(@Param('id') id: string) {
    if (!z.uuid().safeParse(id).success) throw new NotFoundException();
    return this.teachers.get(id);
  }
}
