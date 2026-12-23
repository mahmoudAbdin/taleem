import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { responseSchema } from '../common/openapi.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  type CodeBody,
  codeBodySchema,
  type Forgot,
  forgotSchema,
  type Reset,
  resetSchema,
  type SignIn,
  signInResponse,
  signInSchema,
  type SignUp,
  signUpSchema,
  type TokenBody,
  tokenBodySchema,
  userResponse,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { VerificationService } from './verification.service.js';

@ApiTags('Accounts')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly verification: VerificationService,
    private readonly signIns: SignInService,
    private readonly users: UsersRepository,
  ) {}

  @Public()
  @Post('sign-up')
  @ApiOperation({
    summary:
      'Create a student or teacher account, sign in and send the verification email',
  })
  @ApiResponse({
    status: 201,
    description: 'Signed in, email not verified yet',
    schema: responseSchema(userResponse),
  })
  @ApiResponse({
    status: 400,
    description: 'Wrong input, or `weak_password` with a reason',
  })
  @ApiResponse({ status: 409, description: '`email_taken`' })
  @ApiResponse({ status: 429, description: '`too_many_attempts`' })
  async signUp(@Body({ schema: signUpSchema }) body: SignUp, @Ip() ip: string) {
    return { user: await this.auth.signUp(body, ip) };
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiResponse({
    status: 200,
    description: 'Signed in, or waiting for the second step',
    schema: responseSchema(signInResponse),
  })
  @ApiResponse({ status: 401, description: '`invalid_credentials`' })
  @ApiResponse({ status: 403, description: '`account_suspended`' })
  @ApiResponse({
    status: 429,
    description: '`too_many_attempts` with `details.retryAfter` in seconds',
  })
  signIn(@Body({ schema: signInSchema }) body: SignIn, @Ip() ip: string) {
    return this.auth.signIn(body, ip);
  }

  @Public()
  @Post('sign-out')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out of this device' })
  @ApiResponse({ status: 204, description: 'Signed out, or was not signed in' })
  async signOut(): Promise<void> {
    await this.signIns.signOut();
  }

  @Can.Anyone()
  @Post('email/verify-code')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify the email with the 6-digit code' })
  @ApiResponse({
    status: 200,
    description: 'Verified',
    schema: responseSchema(userResponse),
  })
  @ApiResponse({
    status: 400,
    description:
      '`invalid_code` with `details.attemptsLeft`; 0 means a new code is needed',
  })
  async verifyCode(
    @CurrentUser() user: User,
    @Body({ schema: codeBodySchema }) { code }: CodeBody,
  ) {
    await this.verification.verifyCode(user, code);
    return { user: await this.users.findActive(user.id) };
  }

  @Public()
  @Post('email/verify-link')
  @HttpCode(204)
  @ApiOperation({
    summary:
      'Verify the email with the token from the link. Works on any device; signs nobody in',
  })
  @ApiResponse({ status: 204, description: 'Verified' })
  @ApiResponse({ status: 400, description: '`invalid_link`' })
  async verifyLink(
    @Body({ schema: tokenBodySchema }) { token }: TokenBody,
  ): Promise<void> {
    await this.verification.verifyLink(token);
  }

  @Can.Anyone()
  @Post('email/resend')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Send a new code and link. Earlier ones stop working',
  })
  @ApiResponse({ status: 202, description: 'On its way' })
  @ApiResponse({ status: 409, description: '`already_verified`' })
  @ApiResponse({
    status: 429,
    description: '`too_many_attempts` with `details.retryAfter` in seconds',
  })
  async resend(@CurrentUser() user: User): Promise<void> {
    await this.verification.send(user);
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(202)
  @ApiOperation({
    summary:
      'Send a password reset link, if the email has an account. The answer never says',
  })
  @ApiResponse({ status: 202, description: 'Accepted' })
  async forgot(
    @Body({ schema: forgotSchema }) { email }: Forgot,
    @Ip() ip: string,
  ): Promise<void> {
    await this.auth.forgotPassword(email, ip);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(204)
  @ApiOperation({
    summary:
      'Set a new password with the token from the link. Signs out every device',
  })
  @ApiResponse({ status: 204, description: 'Changed' })
  @ApiResponse({
    status: 400,
    description:
      '`invalid_link`, or `weak_password` with a reason (the link still works)',
  })
  async reset(
    @Body({ schema: resetSchema }) { token, password }: Reset,
  ): Promise<void> {
    await this.auth.resetPassword(token, password);
  }
}
