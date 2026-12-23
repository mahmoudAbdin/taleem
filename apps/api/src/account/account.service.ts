import { Injectable } from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import { AuthService } from '../auth/auth.service.js';
import { isStaleAdmin } from '../auth/authentication.store.js';
import { assertGoodPassword } from '../auth/password-policy.js';
import { VerificationService } from '../auth/verification.service.js';
import { apiError } from '../common/api-error.js';
import { EmailsService } from '../emails/emails.service.js';
import type { User } from '../users/user.js';
import { emailTaken, UsersRepository } from '../users/users.repository.js';

@Injectable()
export class AccountService {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
    private readonly verification: VerificationService,
    private readonly emails: EmailsService,
  ) {}

  async changePassword(
    user: User,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    await this.auth.confirmPassword(user, currentPassword);
    assertGoodPassword(newPassword, user);
    await this.users.update(user.id, {
      passwordHash: await this.auth.hash(newPassword),
    });
    await this.sessions.revokeAll(user.id, { except: sessionId });
    await this.emails.send(user.email, user.locale, {
      kind: 'password-changed',
    });
  }

  /** The old address stays in use until the new one is verified. */
  async changeEmail(
    user: User,
    email: string,
    password: string,
  ): Promise<User> {
    await this.auth.confirmPassword(user, password);
    if (email === user.email)
      throw apiError(409, 'already_verified', 'This is already your email');
    if (await this.users.findRow({ email })) throw emailTaken();
    const updated = { ...user, pendingEmail: email };
    // Sending first applies its limits before anything changes. The code is bound to the new address.
    await this.users.update(user.id, { pendingEmail: email });
    try {
      await this.verification.send(updated);
    } catch (error) {
      await this.users.update(user.id, { pendingEmail: user.pendingEmail });
      throw error;
    }
    await this.emails.send(user.email, user.locale, {
      kind: 'email-change',
      newEmail: email,
    });
    return updated;
  }

  async devices(userId: string, currentId: string) {
    const sessions = await this.sessions.list(userId);
    return sessions
      .filter((session) => session.mfa !== 'pending' && !isStaleAdmin(session))
      .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
      .map((session) => ({
        id: session.id,
        current: session.id === currentId,
        userAgent: String(session.metadata?.userAgent ?? ''),
        createdAt: session.createdAt.toISOString(),
        lastActiveAt: session.lastActiveAt.toISOString(),
      }));
  }
}
