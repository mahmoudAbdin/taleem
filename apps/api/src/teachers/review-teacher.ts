// Development only, until the admin page of E06. Approves or rejects a waiting teacher:
//   npm run teacher:review -w apps/api -- teacher@example.com approve
//   npm run teacher:review -w apps/api -- teacher@example.com reject "The reason, shown to the teacher"
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { emailSchema } from '../auth/auth.schemas.js';
import { env } from '../config/env.js';
import { UsersRepository } from '../users/users.repository.js';
import { TeachersService } from './teachers.service.js';

const [, , address, decision, reason = ''] = process.argv;
const email = emailSchema.safeParse(address);
const valid = decision === 'approve' || (decision === 'reject' && reason);
if (!email.success || !valid) {
  console.error('Usage: teacher:review -- <email> approve | reject "<reason>"');
  process.exit(1);
}
if (env().NODE_ENV === 'production') {
  console.error(
    'Refused: approval needs the ID and sample lesson checks (E06).',
  );
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
try {
  const user = await app
    .get(UsersRepository, { strict: false })
    .findRow({ email: email.data });
  if (user?.role !== 'teacher') throw new Error('No teacher with this email');
  await app
    .get(TeachersService, { strict: false })
    .review(
      user.id,
      decision === 'approve' ? { approve: true } : { approve: false, reason },
    );
  console.log(`Done: ${decision}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await app.close();
}
