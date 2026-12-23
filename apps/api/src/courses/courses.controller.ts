import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import type { User } from '../users/user.js';
import {
  courseCardSchema,
  courseSchema,
  type CourseSearch,
  courseSearchSchema,
  playSchema,
} from './course.schemas.js';
import { CoursesService } from './courses.service.js';
import { LessonsService } from './lessons.service.js';

@ApiTags('Courses')
@Controller()
export class CoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly lessons: LessonsService,
  ) {}

  @Get('courses')
  @Public()
  @ApiOperation({
    summary: 'Search published courses of approved teachers, newest first',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Title, teacher or subject',
  })
  @ApiQuery({ name: 'subject', required: false, description: 'A subject id' })
  @ApiQuery({ name: 'teacher', required: false, description: 'A teacher id' })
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
        items: z.array(courseCardSchema),
        nextCursor: z.uuid().nullable(),
      }),
    ),
  })
  search(@Query({ schema: courseSearchSchema }) search: CourseSearch) {
    return this.courses.search(search);
  }

  @Get('courses/:id')
  @Public()
  @ApiOperation({ summary: 'A course and its lessons that are ready' })
  @ApiResponse({ status: 200, schema: responseSchema(courseSchema) })
  @ApiResponse({
    status: 404,
    description: 'No such course, not published, or its teacher not approved',
  })
  get(@Id() id: string) {
    return this.courses.get(id);
  }

  @Post('lessons/:id/play')
  @HttpCode(200)
  @Authenticate({ optional: true })
  @Can.Anyone()
  @ApiOperation({
    summary: 'Get links to play a lesson. They work for 2 hours',
    description:
      'Free lessons open for everybody. The course teacher and admins can open every lesson.',
  })
  @ApiResponse({ status: 200, schema: responseSchema(playSchema) })
  @ApiResponse({ status: 403, description: '`subscription_needed`' })
  @ApiResponse({ status: 404, description: 'No such lesson, or not public' })
  @ApiResponse({ status: 409, description: '`lesson_not_ready`' })
  play(@CurrentUser() user: User | null, @Id() id: string) {
    return this.lessons.play(user, id);
  }
}
