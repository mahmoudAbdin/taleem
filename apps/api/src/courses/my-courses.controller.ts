import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import {
  photoUploadResponse,
  photoUploadSchema,
} from '../files/photos.service.js';
import { TeacherPolicy } from '../teachers/teacher.policy.js';
import type { User } from '../users/user.js';
import {
  type CourseChanges,
  courseChangesSchema,
  lessonOrderSchema,
  myCourseCardSchema,
  myCourseSchema,
  type NewCourse,
  newCourseSchema,
  type NewLesson,
  newLessonSchema,
  type Page,
  pageSchema,
  startedLessonSchema,
} from './course.schemas.js';
import { CoursesService } from './courses.service.js';
import { LessonsService } from './lessons.service.js';

const coverKeySchema = z.object({ key: z.string().max(200) });
const course = responseSchema(myCourseSchema);

@ApiTags('My courses')
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({ status: 403, description: 'Not a teacher' })
@Can(TeacherPolicy, 'ownProfile')
@Controller('me/courses')
export class MyCoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly lessons: LessonsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'My courses, newest first' })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: { type: 'integer', default: 20, maximum: 50 },
  })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiResponse({
    status: 200,
    schema: responseSchema(
      z.object({
        items: z.array(myCourseCardSchema),
        nextCursor: z.uuid().nullable(),
      }),
    ),
  })
  mine(@CurrentUser() user: User, @Query({ schema: pageSchema }) page: Page) {
    return this.courses.mine(user, page);
  }

  @Post()
  @ApiOperation({ summary: 'Start a course, as a draft' })
  @ApiResponse({ status: 201, schema: course })
  @ApiResponse({ status: 409, description: '`limit_reached`' })
  create(
    @CurrentUser() user: User,
    @Body({ schema: newCourseSchema }) body: NewCourse,
  ) {
    return this.courses.create(user, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'My course, with every lesson and its state' })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 404, description: 'Not one of my courses' })
  get(@CurrentUser() user: User, @Id() id: string) {
    return this.courses.getMine(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change my course. Live at once if published' })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 400, description: '`course_incomplete`' })
  @ApiResponse({ status: 409, description: '`course_removed`' })
  update(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: courseChangesSchema }) changes: CourseChanges,
  ) {
    return this.courses.update(user, id, changes);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a draft with its lessons' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: '`course_was_published`' })
  delete(@CurrentUser() user: User, @Id() id: string) {
    return this.courses.delete(user, id);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publish my course. Students see it once I am approved',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({
    status: 400,
    description: '`course_incomplete`, with `details.missing`',
  })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  @ApiResponse({ status: 409, description: '`course_removed`' })
  publish(@CurrentUser() user: User, @Id() id: string) {
    return this.courses.publish(user, id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Hide my course from students' })
  @ApiResponse({ status: 200, schema: course })
  unpublish(@CurrentUser() user: User, @Id() id: string) {
    return this.courses.unpublish(user, id);
  }

  @Post(':id/cover/uploads')
  @ApiOperation({
    summary: 'Get a link to upload a cover to (JPG, PNG or WebP, 10 MB)',
    description:
      'Send the file to `url` with `method` and `headers` within 10 minutes, then call PUT cover with `key`.',
  })
  @ApiResponse({ status: 201, schema: responseSchema(photoUploadResponse) })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  startCover(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: photoUploadSchema })
    body: z.infer<typeof photoUploadSchema>,
  ) {
    return this.courses.startCover(user, id, body);
  }

  @Put(':id/cover')
  @ApiOperation({ summary: 'Use an uploaded file as the cover' })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 400, description: '`invalid_photo`' })
  setCover(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: coverKeySchema }) { key }: z.infer<typeof coverKeySchema>,
  ) {
    return this.courses.setCover(user, id, key);
  }

  @Delete(':id/cover')
  @ApiOperation({ summary: 'Remove the cover' })
  @ApiResponse({ status: 200, schema: course })
  removeCover(@CurrentUser() user: User, @Id() id: string) {
    return this.courses.setCover(user, id, null);
  }

  @Post(':id/lessons')
  @ApiOperation({
    summary: 'Add a lesson and get a way to upload its file',
    description:
      'MP4, MOV, MKV or WebM up to 5 GB; MP3, M4A or WAV up to 500 MB. `upload.mode` says how to send it: `single` is one request, `parts` asks for a link for each part.',
  })
  @ApiResponse({ status: 201, schema: responseSchema(startedLessonSchema) })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  @ApiResponse({
    status: 409,
    description: '`limit_reached` or `course_removed`',
  })
  addLesson(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: newLessonSchema }) body: NewLesson,
  ) {
    return this.lessons.create(user, id, body);
  }

  @Put(':id/lessons/order')
  @ApiOperation({ summary: 'Put the lessons in this order' })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 400, description: 'Not every lesson exactly once' })
  async reorder(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: lessonOrderSchema })
    { ids }: z.infer<typeof lessonOrderSchema>,
  ) {
    await this.lessons.reorder(user, id, ids);
    return this.courses.getMine(user, id);
  }
}
