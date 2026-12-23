import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { sql } from 'drizzle-orm';
import { AuthenticationStore } from '../src/auth/authentication.store.js';
import { createDatabase } from './support/app.js';

/** A small cap, so the suite can check that old links are dropped. */
class CappedStore extends AuthenticationStore {
  protected override readonly maxPending = 3;
}

// NestJS's own rules for a store, including requests racing each other on real connections.
describe('AuthenticationStore', () => {
  let database: Awaited<ReturnType<typeof createDatabase>>;
  beforeAll(async () => (database = await createDatabase()));
  afterAll(() => database?.drop());

  const create = async () => {
    await database.db.execute(
      sql`truncate sessions, mfa_authenticators, mfa_recovery_codes, mfa_failures, email_tokens`,
    );
    const store = new CappedStore(database.db, new AuthenticationStorage());
    return { sessions: store, mfa: store, emailTokens: store };
  };
  const contracts = ['sessions', 'mfa', 'emailTokens'] as const;
  for (const c of authenticationStoreContract(create, {
    contracts: [...contracts],
    concurrent: true,
    maxPending: 3,
  })) {
    it(c.name, c.run);
  }
});
