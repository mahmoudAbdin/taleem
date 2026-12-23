import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  emailSchema,
  localeSchema,
  nameSchema,
  passwordSchema,
  tokenSchema,
  userResponse,
} from '../auth/auth.schemas.js';
import { responseSchema } from '../common/openapi.js';
import type { User } from '../users/user.js';
import { AdminPolicy } from './admin.policy.js';
import { InvitationsService } from './invitations.service.js';

const inviteSchema = z.object({
  email: emailSchema,
  locale: localeSchema.default('ar'),
});
const acceptSchema = z.object({
  token: tokenSchema,
  name: nameSchema,
  password: passwordSchema,
});
const invitation = z.object({ email: z.email(), expiresAt: z.iso.datetime() });

@ApiTags('Admin invitations')
@Controller('admin/invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Authenticate({ mfa: true })
  @Can(AdminPolicy, 'manage')
  @Post()
  @ApiOperation({ summary: 'Invite an admin by email (48 hours, once)' })
  @ApiResponse({
    status: 201,
    schema: responseSchema(invitation.pick({ expiresAt: true })),
  })
  @ApiResponse({ status: 403, description: 'Not an admin' })
  @ApiResponse({ status: 409, description: '`email_taken`' })
  invite(
    @CurrentUser() admin: User,
    @Body({ schema: inviteSchema }) body: z.infer<typeof inviteSchema>,
  ) {
    return this.invitations.invite(admin, body.email, body.locale);
  }

  @Authenticate({ mfa: true })
  @Can(AdminPolicy, 'manage')
  @Get()
  @ApiOperation({
    summary: 'Invitations waiting to be accepted (the newest 100)',
  })
  @ApiResponse({
    status: 200,
    schema: responseSchema(z.object({ items: z.array(invitation) })),
  })
  async list() {
    return { items: await this.invitations.list() };
  }

  @Public()
  @Post('accept')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Join as an admin with the token from the invitation, and sign in',
  })
  @ApiResponse({
    status: 201,
    description: 'Joined; two-step login must be set up next',
    schema: responseSchema(userResponse),
  })
  @ApiResponse({
    status: 400,
    description: '`invalid_link` or `weak_password`',
  })
  async accept(
    @Body({ schema: acceptSchema }) body: z.infer<typeof acceptSchema>,
  ) {
    return {
      user: await this.invitations.accept(body.token, body.name, body.password),
    };
  }
}
