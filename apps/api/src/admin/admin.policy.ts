import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class AdminPolicy {
  manage(user: User | null): boolean {
    return user?.role === 'admin';
  }
}
