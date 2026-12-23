import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminPolicy } from '../admin/admin.policy.js';
import { responseSchema } from '../common/openapi.js';
import type { User } from '../users/user.js';
import {
  managedSubjectSchema,
  type NewSubject,
  newSubjectSchema,
  type SubjectChanges,
  subjectChangesSchema,
  type SubjectOrder,
  subjectOrderSchema,
  subjectSchema,
} from './subject.schemas.js';
import { SubjectsService } from './subjects.service.js';

@ApiTags('Admin subjects')
@ApiResponse({ status: 403, description: 'Not an admin' })
@Authenticate({ mfa: true })
@Can(AdminPolicy, 'manage')
@Controller('admin/subjects')
export class AdminSubjectsController {
  constructor(private readonly subjects: SubjectsService) {}

  @Get()
  @ApiOperation({ summary: 'Every subject, hidden ones too' })
  @ApiResponse({
    status: 200,
    schema: responseSchema(z.object({ items: z.array(managedSubjectSchema) })),
  })
  async list() {
    return { items: await this.subjects.all() };
  }

  @Post()
  @ApiOperation({ summary: 'Add a subject at the end of the list' })
  @ApiResponse({ status: 201, schema: responseSchema(subjectSchema) })
  @ApiResponse({ status: 409, description: '`subject_exists`' })
  create(
    @CurrentUser() admin: User,
    @Body({ schema: newSubjectSchema }) body: NewSubject,
  ) {
    return this.subjects.create(admin, body);
  }

  @Put('order')
  @HttpCode(204)
  @ApiOperation({ summary: 'Set the order of all subjects' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: 'A subject is missing or unknown' })
  async reorder(
    @CurrentUser() admin: User,
    @Body({ schema: subjectOrderSchema }) { ids }: SubjectOrder,
  ) {
    await this.subjects.reorder(admin, ids);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Rename, hide or show a subject',
    description:
      'A hidden subject is not offered to teachers or students. Teachers who already have it keep it.',
  })
  @ApiResponse({ status: 200, schema: responseSchema(subjectSchema) })
  @ApiResponse({ status: 404, description: 'No such subject' })
  @ApiResponse({ status: 409, description: '`subject_exists`' })
  update(
    @CurrentUser() admin: User,
    @Param('id') id: string,
    @Body({ schema: subjectChangesSchema }) body: SubjectChanges,
  ) {
    return this.subjects.update(admin, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a subject that no teacher has' })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, description: 'No such subject' })
  @ApiResponse({ status: 409, description: '`subject_in_use`' })
  async remove(@CurrentUser() admin: User, @Param('id') id: string) {
    await this.subjects.remove(admin, id);
  }
}
