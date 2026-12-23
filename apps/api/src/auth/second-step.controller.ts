import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  CurrentUser,
  MfaService,
  Public,
  SignInService,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminPolicy } from '../admin/admin.policy.js';
import { apiError } from '../common/api-error.js';
import { responseSchema } from '../common/openapi.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  type CodeBody,
  codeBodySchema,
  type SecondStep,
  secondStepSchema,
  userResponse,
} from './auth.schemas.js';

const wrongCode = () => apiError(400, 'invalid_code', 'Wrong code');

/** Two-step login with an authenticator app. Required for admins, not offered to others in v1. */
@ApiTags('Two-step login')
@Controller('auth/second-step')
export class SecondStepController {
  constructor(
    private readonly mfa: MfaService,
    private readonly signIns: SignInService,
    private readonly users: UsersRepository,
  ) {}

  @Can(AdminPolicy, 'manage')
  @Post('setup')
  @ApiOperation({ summary: 'Start connecting an authenticator app' })
  @ApiResponse({
    status: 201,
    schema: responseSchema(z.object({ secret: z.string(), uri: z.string() })),
  })
  @ApiResponse({ status: 409, description: 'An app is already connected' })
  setup(@CurrentUser() user: User) {
    return this.mfa.enroll(user.id, user.email);
  }

  @Can(AdminPolicy, 'manage')
  @Post('confirm')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Finish connecting the app with a code from it. Recovery codes are shown only here',
  })
  @ApiResponse({
    status: 200,
    schema: responseSchema(z.object({ recoveryCodes: z.array(z.string()) })),
  })
  @ApiResponse({ status: 400, description: '`invalid_code`' })
  async confirm(
    @CurrentUser('id') userId: string,
    @Body({ schema: codeBodySchema }) { code }: CodeBody,
  ) {
    if (!(await this.signIns.confirmMfa(userId, code))) throw wrongCode();
    return { recoveryCodes: await this.mfa.generateRecoveryCodes(userId) };
  }

  // Public because a sign-in waiting for its second step counts as signed in nowhere.
  @Public()
  @Post('verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Finish signing in with a code from the app, or a recovery code',
  })
  @ApiResponse({ status: 200, schema: responseSchema(userResponse) })
  @ApiResponse({
    status: 400,
    description:
      '`invalid_code`. After 5 wrong codes, all are refused for 15 minutes',
  })
  async verify(@Body({ schema: secondStepSchema }) body: SecondStep) {
    const issued = await this.signIns.completeMfa(body);
    if (!issued) throw wrongCode();
    return { user: await this.users.findActive(issued.session.userId) };
  }
}
