import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import type { User } from '../users/user.js';
import {
  courseProgressSchema,
  type LearningPage,
  learningPageSchema,
  learningSchema,
  type NewProgress,
  newProgressSchema,
  progressSchema,
} from './learning.schemas.js';
import { LearningService } from './learning.service.js';

@ApiTags('My learning')
@ApiResponse({ status: 401, description: 'Not signed in' })
@Can.Anyone()
@Controller('me/learning')
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get()
  @ApiOperation({
    summary: 'Courses I started, the last one played first',
    description: 'Courses that are no longer public are left out.',
  })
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
        items: z.array(learningSchema),
        nextCursor: z.iso.datetime().nullable(),
      }),
    ),
  })
  mine(
    @CurrentUser() user: User,
    @Query({ schema: learningPageSchema }) page: LearningPage,
  ) {
    return this.learning.mine(user, page);
  }

  @Get('courses/:id')
  @ApiOperation({ summary: 'Where I am in a course' })
  @ApiResponse({ status: 200, schema: responseSchema(courseProgressSchema) })
  @ApiResponse({
    status: 404,
    description: 'No such course, or students cannot see it now',
  })
  course(@CurrentUser() user: User, @Id() id: string) {
    return this.learning.ofCourse(user, id);
  }

  @Put('lessons/:id')
  @ApiOperation({
    summary: 'Save where I am in a lesson',
    description:
      'Send it every 30 seconds while playing, on pause, and when the player closes.',
  })
  @ApiResponse({ status: 200, schema: responseSchema(progressSchema) })
  @ApiResponse({ status: 403, description: '`subscription_needed`' })
  @ApiResponse({ status: 404, description: 'No such lesson, or not public' })
  save(
    @CurrentUser() user: User,
    @Id() id: string,
    @Body({ schema: newProgressSchema }) body: NewProgress,
  ) {
    return this.learning.save(user, id, body);
  }
}
