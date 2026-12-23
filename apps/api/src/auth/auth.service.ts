import { Injectable, Logger } from '@nestjs/common';
import {
  PasswordHasher,
  PasswordResetService,
  SignInService,
} from '@nestjs/authentication';
import { apiError } from '../common/api-error.js';
import { clientNetwork, LimitsService } from '../limits/limits.service.js';
import { toUser, type User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import type { SignIn, SignInResponse, SignUp } from './auth.schemas.js';
import { assertGoodPassword } from './password-policy.js';
import { VerificationService } from './verification.service.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly signIns: SignInService,
    private readonly verification: VerificationService,
    private readonly resets: PasswordResetService,
    private readonly limits: LimitsService,
  ) {}

  async signUp(
    { password, ...person }: SignUp,
    ip: string | undefined,
  ): Promise<User> {
    assertGoodPassword(password, person);
    // Loose, because a mobile network can put many people behind one address.
    await this.limits.take({
      key: `sign-up:${clientNetwork(ip)}`,
      max: 100,
      seconds: 3600,
    });
    const user = await this.users.create({
      ...person,
      passwordHash: await this.hasher.hash(password),
    });
    await this.startSession(user);
    // The account exists now: a queue problem must not fail the sign-up. "Send again" recovers it.
    await this.verification
      .send(user)
      .catch((error: Error) =>
        this.logger.error(
          `Verification email for ${user.id} not queued: ${error.message}`,
        ),
      );
    return user;
  }

  async signIn(
    { email, password }: SignIn,
    ip: string | undefined,
  ): Promise<SignInResponse> {
    const network = clientNetwork(ip);
    await this.limits.beginPassword(`${email}|${network}`);
    await this.limits.take({
      key: `sign-in:${network}`,
      max: 100,
      seconds: 900,
    });

    const row = await this.users.findRow({ email });
    // With no account, a stand-in hash is checked, so the answer takes as long as a wrong password.
    if (!(await this.hasher.verify(password, row?.passwordHash)) || !row) {
      throw apiError(401, 'invalid_credentials', 'Wrong email or password');
    }
    // Only wrong passwords count: a whole school can share one address.
    await this.limits.passwordCorrect(`${email}|${network}`);
    await this.limits.giveBack(`sign-in:${network}`);
    if (row.suspendedAt)
      throw apiError(403, 'account_suspended', 'This account is suspended');
    if (this.hasher.needsRehash(row.passwordHash)) {
      await this.users.update(row.id, {
        passwordHash: await this.hasher.hash(password),
      });
    }

    const user = toUser(row);
    const pending = await this.startSession(user);
    return pending
      ? { secondStepRequired: true, user: null }
      : { secondStepRequired: false, user };
  }

  /** Sets the cookie. True when an authenticator code is still needed. */
  async startSession(user: User): Promise<boolean> {
    const { session } = await this.signIns.signIn(user.id, {
      method: 'password',
      metadata: { role: user.role },
    });
    return session.mfa === 'pending';
  }

  /** Answers the same for every address, so nobody learns who has an account. */
  async forgotPassword(email: string, ip: string | undefined): Promise<void> {
    await this.limits.take({
      key: `forgot:${clientNetwork(ip)}`,
      max: 60,
      seconds: 900,
    });
    const wait = await this.limits.tryTake({
      key: `forgot-email:${email}`,
      max: 5,
      seconds: 3600,
    });
    if (wait === 0) this.resets.request(email);
  }

  async resetPassword(token: string, password: string): Promise<void> {
    if (!(await this.resets.reset(token, password))) {
      throw apiError(
        400,
        'invalid_link',
        'This link is wrong, used or expired',
      );
    }
  }

  /** For changes that ask for the password again. */
  async confirmPassword(user: User, password: string): Promise<void> {
    await this.limits.beginPassword(`confirm|${user.id}`);
    const row = await this.users.findRow({ id: user.id });
    if (!(await this.hasher.verify(password, row?.passwordHash))) {
      throw apiError(400, 'wrong_password', 'Wrong password');
    }
    await this.limits.passwordCorrect(`confirm|${user.id}`);
  }

  hash(password: string): Promise<string> {
    return this.hasher.hash(password);
  }
}
