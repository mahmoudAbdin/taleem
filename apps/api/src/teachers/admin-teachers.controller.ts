import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminPolicy } from '../admin/admin.policy.js';
import { responseSchema } from '../common/openapi.js';
import { Id } from '../common/uuid.js';
import type { User } from '../users/user.js';
import {
  documentLinkSchema,
  rejectionSchema,
  reviewCardSchema,
  reviewSchema,
  type ReviewSearch,
  reviewSearchSchema,
} from './teacher.schemas.js';
import { TeachersService } from './teachers.service.js';

const review = responseSchema(reviewSchema);

/** Teacher approval (CAP-8). Every decision and every view of an ID is recorded with the admin. */
@ApiTags('Admin teachers')
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({
  status: 403,
  description: 'Not an admin, or `mfa_required` before two-step login',
})
@Authenticate({ mfa: true })
@Can(AdminPolicy, 'manage')
@Controller('admin/teachers')
export class AdminTeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get()
  @ApiOperation({ summary: 'Teachers in one state, oldest sent first' })
  @ApiQuery({
    name: 'status',
    required: false,
    schema: {
      type: 'string',
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  })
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
        items: z.array(reviewCardSchema),
        nextCursor: z.string().nullable(),
      }),
    ),
  })
  list(@Query({ schema: reviewSearchSchema }) search: ReviewSearch) {
    return this.teachers.reviews(search);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'A teacher page with its ID document and sample lesson',
    description:
      'The sample plays with POST /lessons/{id}/play. The ID document opens with POST id-document-link.',
  })
  @ApiResponse({ status: 200, schema: review })
  @ApiResponse({ status: 404, description: 'No such teacher page' })
  get(@Id() id: string) {
    return this.teachers.review(id);
  }

  @Post(':id/id-document-link')
  @HttpCode(200)
  @ApiOperation({
    summary: 'A link that opens the ID document for 5 minutes',
    description: 'Each call is recorded with the admin who made it.',
  })
  @ApiResponse({ status: 200, schema: responseSchema(documentLinkSchema) })
  @ApiResponse({ status: 404, description: 'No ID document' })
  idDocumentLink(@CurrentUser() admin: User, @Id() id: string) {
    return this.teachers.idDocumentLink(admin, id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Approve a waiting page: students can find it at once',
    description:
      'The teacher is emailed. Courses are not changed: published ones appear with the page.',
  })
  @ApiResponse({ status: 200, schema: review })
  @ApiResponse({ status: 404, description: 'No such teacher page' })
  @ApiResponse({ status: 409, description: '`not_pending`' })
  approve(@CurrentUser() admin: User, @Id() id: string) {
    return this.teachers.decide(admin, id, { approve: true });
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Reject a waiting page with a reason the teacher sees',
    description:
      'The teacher is emailed the reason, and can change the page and send it again.',
  })
  @ApiResponse({ status: 200, schema: review })
  @ApiResponse({ status: 400, description: 'No reason' })
  @ApiResponse({ status: 404, description: 'No such teacher page' })
  @ApiResponse({ status: 409, description: '`not_pending`' })
  reject(
    @CurrentUser() admin: User,
    @Id() id: string,
    @Body({ schema: rejectionSchema })
    { reason }: z.infer<typeof rejectionSchema>,
  ) {
    return this.teachers.decide(admin, id, { approve: false, reason });
  }
}
