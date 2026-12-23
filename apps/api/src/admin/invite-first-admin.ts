// Creates the invitation for the first admin and prints its link. Works only while there is none:
//   npm run admin:invite -w apps/api -- someone@example.com [ar|en]
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { emailSchema, localeSchema } from '../auth/auth.schemas.js';
import { InvitationsService } from './invitations.service.js';

const email = emailSchema.safeParse(process.argv[2]);
const locale = localeSchema.safeParse(process.argv[3] ?? 'ar');
if (!email.success || !locale.success) {
  console.error(
    'Usage: npm run admin:invite -w apps/api -- someone@example.com [ar|en]',
  );
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
try {
  const link = await app
    .get(InvitationsService, { strict: false })
    .inviteFirst(email.data, locale.data);
  console.log(
    `Open this link within 48 hours to become the first admin:\n\n${link}\n`,
  );
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await app.close();
}
