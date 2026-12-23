import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  type PasswordResetAccount,
  PasswordResetHandler,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { EmailsService } from '../emails/emails.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { assertGoodPassword } from './password-policy.js';
import { webLink } from './verification.service.js';

@Injectable()
export class ResetHandler extends PasswordResetHandler {
  constructor(
    private readonly users: UsersRepository,
    private readonly emails: EmailsService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const row = await this.users.findRow({ email });
    return row && !row.suspendedAt
      ? { id: row.id, email: row.email, passwordHash: row.passwordHash }
      : null;
  }

  async send(link: PasswordResetLink): Promise<void> {
    const user = await this.users.findActive(link.userId);
    if (user) {
      await this.emails.send(link.email, user.locale, {
        kind: 'reset',
        url: webLink(user.locale, 'reset-password', link.url),
      });
    }
  }

  async validateNewPassword(
    account: PasswordResetAccount,
    password: string,
  ): Promise<void> {
    const row = await this.users.findRow({ id: account.id });
    if (row) assertGoodPassword(password, row);
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    const user = await this.users.update(userId, { passwordHash });
    if (user)
      await this.emails.send(user.email, user.locale, {
        kind: 'password-changed',
      });
  }
}
