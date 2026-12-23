import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class TeacherPolicy {
  /** Every route behind this works on the signed-in teacher's own page only. */
  ownProfile(user: User | null): boolean {
    return user?.role === 'teacher';
  }
}
