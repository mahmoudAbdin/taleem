import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { MailConnectionError, Mailer } from '@nestjs/mail';
import type { Job, Queue } from 'bullmq';
import { seal, unseal } from '../common/crypto.js';
import { type Email, type Locale, renderEmail } from './email-content.js';

export const EMAIL_QUEUE = 'emails';
const PURPOSE = 'queued-email';

interface QueuedEmail {
  to: string;
  locale: Locale;
  email: Email;
}

/** Puts emails in the queue. Requests never wait for the email provider. */
@Injectable()
export class EmailsService {
  constructor(
    @InjectQueue(EMAIL_QUEUE) private readonly queue: Queue<{ sealed: string }>,
  ) {}

  async send(to: string, locale: Locale, email: Email): Promise<void> {
    // Encrypted: the queue would otherwise hold working codes and links.
    await this.queue.add(email.kind, {
      sealed: seal(PURPOSE, { to, locale, email } satisfies QueuedEmail),
    });
  }
}

/** Sends queued emails, trying again when the provider fails. */
@Processor(EMAIL_QUEUE, { concurrency: 5 })
export class EmailsProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailsProcessor.name);

  constructor(private readonly mailer: Mailer) {
    super();
  }

  async process(job: Job<{ sealed: string }>): Promise<void> {
    const { to, locale, email } = unseal<QueuedEmail>(PURPOSE, job.data.sealed);
    try {
      await this.mailer.send({
        to: { address: to },
        ...renderEmail(email, locale),
      });
    } catch (error) {
      // Other errors may quote the address, which stays out of the logs.
      const reason =
        error instanceof MailConnectionError
          ? error.message
          : (error as Error).name;
      this.logger.warn(
        `Email "${job.name}" failed on try ${job.attemptsMade + 1}: ${reason}`,
      );
      throw error;
    }
  }
}
