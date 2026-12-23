import { Module } from '@nestjs/common';
import { AdminPolicy } from '../admin/admin.policy.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthenticationStore } from './authentication.store.js';
import { ResetHandler } from './password-reset.handler.js';
import { SecondStepController } from './second-step.controller.js';
import { SessionAuth } from './session.auth.js';
import {
  VerificationHandler,
  VerificationService,
} from './verification.service.js';

@Module({
  controllers: [AuthController, SecondStepController],
  providers: [
    AdminPolicy,
    AuthenticationStore,
    AuthService,
    ResetHandler,
    SessionAuth,
    VerificationHandler,
    VerificationService,
  ],
  exports: [AuthService, VerificationService],
})
export class AuthModule {}
