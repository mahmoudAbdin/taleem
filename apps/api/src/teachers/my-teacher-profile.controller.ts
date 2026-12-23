import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { responseSchema } from '../common/openapi.js';
import {
  photoUploadResponse,
  photoUploadSchema,
} from '../files/photos.service.js';
import type { User } from '../users/user.js';
import { TeacherPolicy } from './teacher.policy.js';
import {
  myProfileSchema,
  profileChangesSchema,
  type ProfileChanges,
} from './teacher.schemas.js';
import { TeachersService } from './teachers.service.js';

const photoKeySchema = z.object({ key: z.string().max(200) });
const profile = responseSchema(myProfileSchema);

@ApiTags('My teacher profile')
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({ status: 403, description: 'Not a teacher' })
@Can(TeacherPolicy, 'ownProfile')
@Controller('me/teacher-profile')
export class MyTeacherProfileController {
  constructor(private readonly teachers: TeachersService) {}

  @Get()
  @ApiOperation({ summary: 'My teacher page and its approval status' })
  @ApiResponse({ status: 200, schema: profile })
  mine(@CurrentUser() user: User) {
    return this.teachers.mine(user);
  }

  @Patch()
  @ApiOperation({ summary: 'Change my page. Live at once if it is approved' })
  @ApiResponse({ status: 200, schema: profile })
  @ApiResponse({
    status: 400,
    description:
      '`profile_incomplete` when a page that was already sent would lose a needed part',
  })
  update(
    @CurrentUser() user: User,
    @Body({ schema: profileChangesSchema }) changes: ProfileChanges,
  ) {
    return this.teachers.update(user, changes);
  }

  @Post('submit')
  @HttpCode(200)
  @ApiOperation({ summary: 'Ask Taleem to approve my page' })
  @ApiResponse({ status: 200, schema: profile })
  @ApiResponse({
    status: 400,
    description: '`profile_incomplete`, with `details.missing`',
  })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  @ApiResponse({ status: 409, description: '`already_submitted`' })
  submit(@CurrentUser() user: User) {
    return this.teachers.submit(user);
  }

  @Post('photo/uploads')
  @ApiOperation({
    summary: 'Get a link to upload a photo to (JPG, PNG or WebP, 10 MB)',
    description:
      'Send the file to `url` with `method` and `headers` within 10 minutes, then call PUT photo with `key`.',
  })
  @ApiResponse({ status: 201, schema: responseSchema(photoUploadResponse) })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  startPhoto(
    @CurrentUser() user: User,
    @Body({ schema: photoUploadSchema })
    body: z.infer<typeof photoUploadSchema>,
  ) {
    return this.teachers.startPhoto(user, body);
  }

  @Put('photo')
  @ApiOperation({ summary: 'Use an uploaded file as my photo' })
  @ApiResponse({ status: 200, schema: profile })
  @ApiResponse({ status: 400, description: '`invalid_photo`' })
  setPhoto(
    @CurrentUser() user: User,
    @Body({ schema: photoKeySchema }) { key }: z.infer<typeof photoKeySchema>,
  ) {
    return this.teachers.setPhoto(user, key);
  }

  @Delete('photo')
  @ApiOperation({ summary: 'Remove my photo' })
  @ApiResponse({ status: 200, schema: profile })
  removePhoto(@CurrentUser() user: User) {
    return this.teachers.removePhoto(user);
  }
}
