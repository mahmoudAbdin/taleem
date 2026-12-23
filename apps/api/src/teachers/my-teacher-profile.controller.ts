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
import {
  photoUploadResponse,
  photoUploadSchema,
} from '../files/photos.service.js';
import type { User } from '../users/user.js';
import { TeacherPolicy } from './teacher.policy.js';
import {
  idDocumentUploadSchema,
  myProfileSchema,
  type Page,
  pageSchema,
  profileChangesSchema,
  type ProfileChanges,
  sampleChoiceSchema,
  sampleLessonSchema,
  uploadedKeySchema,
} from './teacher.schemas.js';
import { TeachersService } from './teachers.service.js';

const photoKeySchema = uploadedKeySchema;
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
  @ApiResponse({
    status: 403,
    description: '`email_unverified`',
  })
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

  @Post('id-document/uploads')
  @ApiOperation({
    summary:
      'Get a link to upload my ID document to (JPG, PNG, HEIC or PDF, 10 MB)',
    description:
      'Send the file to `url` with `method` and `headers` within 10 minutes, then call PUT id-document with `key`. Only before the page is sent. The file can be replaced, never downloaded.',
  })
  @ApiResponse({ status: 201, schema: responseSchema(photoUploadResponse) })
  @ApiResponse({
    status: 400,
    description: '`invalid_id_document` or `id_document_too_large`',
  })
  @ApiResponse({ status: 403, description: '`email_unverified`' })
  @ApiResponse({ status: 409, description: '`already_submitted`' })
  startIdDocument(
    @CurrentUser() user: User,
    @Body({ schema: idDocumentUploadSchema })
    body: z.infer<typeof idDocumentUploadSchema>,
  ) {
    return this.teachers.startIdDocument(user, body);
  }

  @Put('id-document')
  @ApiOperation({
    summary: 'Use an uploaded file as my ID document',
    description:
      'Its type is read from its bytes. A file that is not JPG, PNG, HEIC or PDF is deleted.',
  })
  @ApiResponse({ status: 200, schema: profile })
  @ApiResponse({
    status: 400,
    description: '`invalid_id_document` or `id_document_too_large`',
  })
  @ApiResponse({ status: 409, description: '`already_submitted`' })
  setIdDocument(
    @CurrentUser() user: User,
    @Body({ schema: uploadedKeySchema })
    { key }: z.infer<typeof uploadedKeySchema>,
  ) {
    return this.teachers.setIdDocument(user, key);
  }

  @Get('sample-lessons')
  @ApiOperation({
    summary: 'My ready lessons, newest first, to choose a sample from',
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
        items: z.array(sampleLessonSchema),
        nextCursor: z.uuid().nullable(),
      }),
    ),
  })
  sampleChoices(
    @CurrentUser() user: User,
    @Query({ schema: pageSchema }) page: Page,
  ) {
    return this.teachers.sampleChoices(user, page);
  }

  @Put('sample-lesson')
  @ApiOperation({
    summary: 'Choose the lesson the Taleem team plays to review my page',
    description:
      'One of my own lessons that is ready. Only before the page is sent.',
  })
  @ApiResponse({ status: 200, schema: profile })
  @ApiResponse({ status: 400, description: '`invalid_sample_lesson`' })
  @ApiResponse({ status: 409, description: '`already_submitted`' })
  setSampleLesson(
    @CurrentUser() user: User,
    @Body({ schema: sampleChoiceSchema })
    { lessonId }: z.infer<typeof sampleChoiceSchema>,
  ) {
    return this.teachers.setSampleLesson(user, lessonId);
  }
}
