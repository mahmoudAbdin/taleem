import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AccountModule } from './account/account.module.js';
import { StorageModule } from '@nestjs/storage';
import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { env } from './config/env.js';
import { CoursesModule } from './courses/courses.module.js';
import { EmailsModule } from './emails/emails.module.js';
import { HealthController } from './health/health.controller.js';
import { LearningModule } from './learning/learning.module.js';
import { LimitsModule } from './limits/limits.module.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { FilesModule } from './files/files.module.js';
import { createStorage } from './files/storage.js';
import { MediaModule } from './media/media.module.js';
import { SubjectsModule } from './subjects/subjects.module.js';
import { TeachersModule } from './teachers/teachers.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: env().DATABASE_URL }),
    }),
    BullModule.forRootAsync({
      useFactory: () => ({ connection: { url: env().REDIS_URL } }),
    }),
    // Every route needs sign-in unless it is @Public(). Limits: docs/architecture/accounts-and-security.md
    AuthenticationModule.forRootAsync({
      useFactory: () => ({
        session: {
          absoluteTtl: '90d',
          idleTtl: '30d', // admins: 30 minutes and 12 hours, see AuthenticationStore
          trustedOrigins: env().CORS_ORIGINS,
          metadata: (request) => ({
            userAgent: String(request.headers['user-agent'] ?? '').slice(
              0,
              300,
            ),
          }),
        },
        emailVerification: { url: `${env().WEB_URL}/verify-email`, ttl: '24h' },
        passwordReset: { url: `${env().WEB_URL}/reset-password`, ttl: '1h' },
        mfa: {
          issuer: 'Taleem',
          encryption: { keys: [env().TOTP_ENCRYPTION_KEY] },
        },
      }),
    }),
    // After authentication. A route that declares no @Can() is refused.
    AuthorizationModule.forRoot(),
    StorageModule.forRootAsync({ useFactory: () => createStorage(env()) }),
    LimitsModule,
    EmailsModule,
    UsersModule,
    AuthModule,
    AccountModule,
    AdminModule,
    FilesModule,
    SubjectsModule,
    TeachersModule,
    CoursesModule,
    LearningModule,
    MediaModule,
    MaintenanceModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
