import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { MailModule, SmtpTransport } from '@nestjs/mail';
import { env } from '../config/env.js';
import {
  EMAIL_QUEUE,
  EmailsProcessor,
  EmailsService,
} from './emails.service.js';

/** Encryption is required, except to Mailpit, the test inbox inside our own Docker network. */
function smtp(url: string) {
  const testInbox = new URL(url).hostname === 'mailpit';
  return new SmtpTransport({
    url,
    pool: true,
    startTls: testInbox ? 'never' : 'required',
  });
}

@Global()
@Module({
  imports: [
    MailModule.forRootAsync({
      useFactory: () => ({
        transport: smtp(env().SMTP_URL),
        from: env().MAIL_FROM,
      }),
    }),
    BullModule.registerQueue({
      name: EMAIL_QUEUE,
      defaultJobOptions: {
        attempts: 6,
        backoff: { type: 'exponential', delay: 5000 }, // about 3 minutes in all
        removeOnComplete: true,
        removeOnFail: { age: 24 * 3600 },
      },
    }),
  ],
  providers: [EmailsService, EmailsProcessor],
  exports: [EmailsService],
})
export class EmailsModule {}
