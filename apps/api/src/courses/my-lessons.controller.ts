import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import { TeacherPolicy } from '../teachers/teacher.policy.js';
import type { User } from '../users/user.js';
import {
  type LessonChanges,
  lessonChangesSchema,
  type LessonFile,
  lessonFileSchema,
  myLessonSchema,
  partNumbersSchema,
  partsSchema,
  startedLessonSchema,
} from './course.schemas.js';
import { LessonsService } from './lessons.service.js';

const lesson = responseSchema(myLessonSchema);

@ApiTags('My courses')
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({ status: 403, description: 'Not a teacher' })
@ApiResponse({ status: 404, description: 'Not one of my lessons' })
@Can(TeacherPolicy, 'ownProfile')
@Controller('me/lessons')
export class MyLessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Rename a lesson, or make it free or paid' })
  @ApiResponse({ status: 200, schema: lesson })
  update(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: lessonChangesSchema }) changes: LessonChanges,
  ) {
    return this.lessons.update(user, id, changes);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a lesson and its files' })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 400,
    description: '`course_incomplete`: the last lesson of a published course',
  })
  delete(@CurrentUser() user: User, @Id() id: string) {
    return this.lessons.delete(user, id);
  }

  @Post(':id/upload')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Continue an interrupted upload, or send another file',
    description:
      'The same file (name, size and type) continues where it stopped: `upload.done` lists the parts that arrived.',
  })
  @ApiResponse({ status: 200, schema: responseSchema(startedLessonSchema) })
  @ApiResponse({ status: 409, description: '`upload_closed`' })
  restart(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: lessonFileSchema }) file: LessonFile,
  ) {
    return this.lessons.restartUpload(user, id, file);
  }

  @Post(':id/upload/parts')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Get links for parts of the file. They work for 1 hour',
  })
  @ApiResponse({ status: 200, schema: responseSchema(partsSchema) })
  @ApiResponse({ status: 409, description: '`upload_closed`' })
  async parts(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: partNumbersSchema })
    { numbers }: z.infer<typeof partNumbersSchema>,
  ) {
    return { items: await this.lessons.signParts(user, id, numbers) };
  }

  @Post(':id/upload/complete')
  @HttpCode(200)
  @ApiOperation({ summary: 'The whole file is sent: start the conversion' })
  @ApiResponse({ status: 200, schema: lesson })
  @ApiResponse({ status: 400, description: '`upload_incomplete`' })
  @ApiResponse({ status: 409, description: '`upload_closed`' })
  complete(@CurrentUser() user: User, @Id() id: string) {
    return this.lessons.completeUpload(user, id);
  }
}
