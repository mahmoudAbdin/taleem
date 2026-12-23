import { eq } from 'drizzle-orm';
import { InvitationsService } from '../../src/admin/invitations.service.js';
import { users } from '../../src/database/schema.js';
import { TeachersService } from '../../src/teachers/teachers.service.js';
import type { Browser, TestApp } from './app.js';
import { authenticatorCode } from './authenticator.js';

let count = 0;
/** A signed-in person with a verified email. */
export async function join(
  taleem: TestApp,
  role: 'teacher' | 'student',
  name: string,
  verified = true,
) {
  const browser = taleem.browser();
  browser.ip = `203.0.113.${++count}`;
  const { body } = await browser.post('/auth/sign-up', {
    name,
    email: `someone${count}@example.com`,
    password: 'a calm river at night',
    role,
  });
  const { id } = (body as { user: { id: string } }).user;
  if (verified)
    await taleem.db
      .update(users)
      .set({ emailVerified: true })
      .where(eq(users.id, id));
  return { browser, id };
}

export async function approve(
  taleem: TestApp,
  teacher: { browser: Browser; id: string },
) {
  await teacher.browser.send('patch', '/me/teacher-profile', {
    bio: 'أدرّس الفيزياء لطلاب الشهادة السودانية منذ سنوات، وأشرح كل فكرة بمثال.',
    school: 'مدرسة الخرطوم الثانوية',
    yearsExperience: 12,
    subjects: ['physics'],
  });
  await teacher.browser.post('/me/teacher-profile/submit');
  await taleem.app
    .get(TeachersService, { strict: false })
    .review(teacher.id, { approve: true });
}

/** The first admin, signed in with both steps. */
export async function joinAdmin(taleem: TestApp): Promise<Browser> {
  const link = await taleem.app
    .get(InvitationsService, { strict: false })
    .inviteFirst('boss@example.com', 'en');
  const browser = taleem.browser();
  await browser.post('/admin/invitations/accept', {
    token: decodeURIComponent(link.split('#token=')[1]),
    name: 'Huda',
    password: 'khartoum-bridge-evening-52',
  });
  const { body } = await browser.post('/auth/second-step/setup');
  await browser.post('/auth/second-step/confirm', {
    code: authenticatorCode((body as { secret: string }).secret),
  });
  return browser;
}
