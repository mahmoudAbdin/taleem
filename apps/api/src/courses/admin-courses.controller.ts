import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { AdminPolicy } from '../admin/admin.policy.js';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import type { User } from '../users/user.js';
import { adminCourseSchema, removalSchema } from './course.schemas.js';
import { RemovalsService } from './removals.service.js';

const course = responseSchema(adminCourseSchema);
type Removal = z.infer<typeof removalSchema>;

/** Content removal (CAP-8). Every removal and restore is recorded with the admin, and the teacher is emailed. */
@ApiTags('Admin courses')
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({
  status: 403,
  description: 'Not an admin, or `mfa_required` before two-step login',
})
@Authenticate({ mfa: true })
@Can(AdminPolicy, 'manage')
@Controller('admin')
export class AdminCoursesController {
  constructor(private readonly removals: RemovalsService) {}

  @Get('courses/:id')
  @ApiOperation({
    summary: 'A course in any state, with every lesson, removed ones included',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 404, description: 'No such course' })
  get(@Id() id: string) {
    return this.removals.course(id);
  }

  @Post('courses/:id/remove')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Remove a course: nobody can find or open it any more',
    description:
      'Nothing is deleted. The teacher keeps it, read-only, with the reason, and is emailed. Search, the API and new play links refuse it at once; the website may show its cached page for up to 5 minutes, and a play link given out before the removal works until it expires (up to 2 hours).',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 400, description: 'No reason' })
  @ApiResponse({ status: 404, description: 'No such course' })
  @ApiResponse({ status: 409, description: '`course_removed`: already' })
  removeCourse(
    @CurrentUser() admin: User,
    @Id() id: string,
    @Body({ schema: removalSchema }) { reason }: Removal,
  ) {
    return this.removals.removeCourse(admin, id, reason);
  }

  @Post('courses/:id/restore')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Restore a removed course, unpublished',
    description:
      'The teacher is emailed and decides when to publish it again. A course that was never published returns as a draft.',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 404, description: 'No such course' })
  @ApiResponse({ status: 409, description: '`not_removed`' })
  restoreCourse(@CurrentUser() admin: User, @Id() id: string) {
    return this.removals.restoreCourse(admin, id);
  }

  @Post('lessons/:id/remove')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Remove one lesson: nobody can open it any more',
    description:
      'The rest of the course does not change. A play link given out before the removal works until it expires (up to 2 hours). Answers with the lesson’s course.',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 400, description: 'No reason' })
  @ApiResponse({ status: 404, description: 'No such lesson' })
  @ApiResponse({ status: 409, description: '`lesson_removed`: already' })
  removeLesson(
    @CurrentUser() admin: User,
    @Id() id: string,
    @Body({ schema: removalSchema }) { reason }: Removal,
  ) {
    return this.removals.removeLesson(admin, id, reason);
  }

  @Post('lessons/:id/restore')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Restore a removed lesson to its course',
    description:
      'Students see it again while the course is visible. Answers with the lesson’s course.',
  })
  @ApiResponse({ status: 200, schema: course })
  @ApiResponse({ status: 404, description: 'No such lesson' })
  @ApiResponse({ status: 409, description: '`not_removed`' })
  restoreLesson(@CurrentUser() admin: User, @Id() id: string) {
    return this.removals.restoreLesson(admin, id);
  }
}
