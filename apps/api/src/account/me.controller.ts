import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Put,
} from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  SessionService,
  type SessionRecord,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  emailSchema,
  localeSchema,
  nameSchema,
  passwordSchema,
  userResponse,
} from '../auth/auth.schemas.js';
import { responseSchema } from '../common/openapi.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { AccountService } from './account.service.js';

const profileSchema = z
  .object({
    name: nameSchema,
    locale: localeSchema,
    shareProfileViews: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
const changePasswordSchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});
const changeEmailSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
const devicesResponse = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      current: z.boolean(),
      userAgent: z.string(),
      createdAt: z.iso.datetime(),
      lastActiveAt: z.iso.datetime(),
    }),
  ),
});

@ApiTags('My account')
@ApiResponse({ status: 401, description: 'Not signed in' })
@Can.Anyone()
@Controller('me')
export class MeController {
  constructor(
    private readonly account: AccountService,
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'The signed-in person' })
  @ApiResponse({ status: 200, schema: responseSchema(userResponse) })
  me(@CurrentUser() user: User) {
    return { user };
  }

  @Patch()
  @ApiOperation({ summary: 'Change name, language or profile-view sharing' })
  @ApiResponse({ status: 200, schema: responseSchema(userResponse) })
  async update(
    @CurrentUser('id') id: string,
    @Body({ schema: profileSchema }) changes: z.infer<typeof profileSchema>,
  ) {
    return { user: await this.users.update(id, changes) };
  }

  @Put('password')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Change the password. Signs out every other device',
  })
  @ApiResponse({ status: 204, description: 'Changed' })
  @ApiResponse({
    status: 400,
    description: '`wrong_password` or `weak_password`',
  })
  async changePassword(
    @CurrentUser() user: User,
    @CurrentSession() session: SessionRecord,
    @Body({ schema: changePasswordSchema })
    body: z.infer<typeof changePasswordSchema>,
  ): Promise<void> {
    await this.account.changePassword(
      user,
      session.id,
      body.currentPassword,
      body.newPassword,
    );
  }

  @Put('email')
  @ApiOperation({
    summary:
      'Ask to change the email. The old one stays until the new one is verified',
  })
  @ApiResponse({ status: 200, schema: responseSchema(userResponse) })
  @ApiResponse({ status: 400, description: '`wrong_password`' })
  @ApiResponse({ status: 409, description: '`email_taken`' })
  async changeEmail(
    @CurrentUser() user: User,
    @Body({ schema: changeEmailSchema })
    body: z.infer<typeof changeEmailSchema>,
  ) {
    return {
      user: await this.account.changeEmail(user, body.email, body.password),
    };
  }

  @Get('devices')
  @ApiOperation({ summary: 'Where I am signed in' })
  @ApiResponse({ status: 200, schema: responseSchema(devicesResponse) })
  async devices(
    @CurrentUser('id') userId: string,
    @CurrentSession() session: SessionRecord,
  ) {
    return { items: await this.account.devices(userId, session.id) };
  }

  @Delete('devices')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out every device except this one' })
  @ApiResponse({ status: 204, description: 'Signed out' })
  async signOutOthers(
    @CurrentUser('id') userId: string,
    @CurrentSession() session: SessionRecord,
  ): Promise<void> {
    await this.sessions.revokeAll(userId, { except: session.id });
  }

  @Delete('devices/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out one device' })
  @ApiResponse({ status: 204, description: 'Signed out' })
  @ApiResponse({ status: 404, description: 'Not one of my devices' })
  async signOutDevice(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    if (!(await this.sessions.revoke(id, { userId })))
      throw new NotFoundException();
  }
}
