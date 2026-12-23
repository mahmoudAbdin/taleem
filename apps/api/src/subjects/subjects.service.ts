import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, eq, max } from 'drizzle-orm';
import { apiError } from '../common/api-error.js';
import { randomToken } from '../common/crypto.js';
import {
  type Database,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../database/database.js';
import {
  adminAudit,
  courses,
  subjects,
  teacherSubjects,
} from '../database/schema.js';
import type { User } from '../users/user.js';
import {
  type ManagedSubject,
  type NewSubject,
  type Subject,
  type SubjectChanges,
  toSubject,
} from './subject.schemas.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Every change is recorded with the admin who made it. */
@Injectable()
export class SubjectsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The subjects teachers can pick and students can filter by. */
  async offered(): Promise<Subject[]> {
    const rows = await this.db
      .select()
      .from(subjects)
      .where(eq(subjects.hidden, false))
      .orderBy(asc(subjects.position), asc(subjects.id));
    return rows.map(toSubject);
  }

  async all(): Promise<ManagedSubject[]> {
    const rows = await this.db
      .select({
        subject: subjects,
        teachers: count(teacherSubjects.profileId),
        courses: this.db.$count(courses, eq(courses.subjectId, subjects.id)),
      })
      .from(subjects)
      .leftJoin(teacherSubjects, eq(teacherSubjects.subjectId, subjects.id))
      .groupBy(subjects.id)
      .orderBy(asc(subjects.position), asc(subjects.id));
    return rows.map(({ subject, ...used }) => ({
      ...toSubject(subject),
      hidden: subject.hidden,
      ...used,
    }));
  }

  /** Added at the end of the list. */
  async create(admin: User, { name }: NewSubject): Promise<Subject> {
    const row = await this.change(async (tx) => {
      const [last] = await tx
        .select({ position: max(subjects.position) })
        .from(subjects);
      const [created] = await tx
        .insert(subjects)
        .values({
          id: await this.newId(tx, name.en),
          nameAr: name.ar,
          nameEn: name.en,
          position: (last.position ?? 0) + 1,
        })
        .returning();
      await this.record(tx, admin, 'subject.created', { id: created.id, name });
      return created;
    });
    return toSubject(row);
  }

  async update(
    admin: User,
    id: string,
    { name, hidden }: SubjectChanges,
  ): Promise<Subject> {
    const row = await this.change(async (tx) => {
      const [updated] = await tx
        .update(subjects)
        .set({ ...(name && { nameAr: name.ar, nameEn: name.en }), hidden })
        .where(eq(subjects.id, id))
        .returning();
      if (!updated) throw new NotFoundException();
      await this.record(tx, admin, 'subject.updated', { id, name, hidden });
      return updated;
    });
    return toSubject(row);
  }

  async remove(admin: User, id: string): Promise<void> {
    await this.change(async (tx) => {
      const [removed] = await tx
        .delete(subjects)
        .where(eq(subjects.id, id))
        .returning();
      if (!removed) throw new NotFoundException();
      await this.record(tx, admin, 'subject.deleted', toSubject(removed));
    });
  }

  async reorder(admin: User, ids: string[]): Promise<void> {
    await this.change(async (tx) => {
      const rows = await tx
        .select({ id: subjects.id })
        .from(subjects)
        .orderBy(asc(subjects.id))
        .for('update');
      const same =
        ids.length === rows.length &&
        new Set(ids).size === ids.length &&
        rows.every(({ id }) => ids.includes(id));
      if (!same)
        throw new BadRequestException('Send every subject exactly once');
      for (const [index, id] of ids.entries())
        await tx
          .update(subjects)
          .set({ position: index + 1 })
          .where(eq(subjects.id, id));
      await this.record(tx, admin, 'subject.reordered', { ids });
    });
  }

  /** Readable in addresses, from the first English name. It stays when the name changes. */
  private async newId(tx: Transaction, name: string): Promise<string> {
    const slug = name
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug && !(await tx.$count(subjects, eq(subjects.id, slug))))
      return slug;
    const suffix = randomToken()
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 6);
    return `${slug || 'subject'}-${suffix.toLowerCase()}`;
  }

  private change<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(work).catch((error: unknown) => {
      if (isUniqueViolation(error))
        throw apiError(409, 'subject_exists', 'This name is already used');
      if (isForeignKeyViolation(error))
        throw apiError(
          409,
          'subject_in_use',
          'Teachers or courses have it: hide it',
        );
      throw error;
    });
  }

  private async record(
    tx: Transaction,
    admin: User,
    action: string,
    details: Record<string, unknown>,
  ) {
    await tx.insert(adminAudit).values({ adminId: admin.id, action, details });
  }
}
