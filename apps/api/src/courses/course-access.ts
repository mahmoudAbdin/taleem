import { Injectable } from '@nestjs/common';
import type { User } from '../users/user.js';

/** The one place that says who may open paid lessons (INV-3). Subscriptions join here in E05. */
@Injectable()
export class CourseAccess {
  /** The course's own teacher, and admins. They also see what is not public. */
  isStaff(user: User | null, ownerId: string): boolean {
    return user !== null && (user.role === 'admin' || user.id === ownerId);
  }

  opensPaid(user: User | null, ownerId: string): boolean {
    return this.isStaff(user, ownerId);
  }
}
