import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { apiError, assertVerified } from '../common/api-error.js';
import { env } from '../config/env.js';
import { EmailsService } from '../emails/emails.service.js';
import { PhotosService } from '../files/photos.service.js';
import { LimitsService } from '../limits/limits.service.js';
import { SubjectsService } from '../subjects/subjects.service.js';
import type { User } from '../users/user.js';
import {
  BIO_MIN,
  type Missing,
  type MyProfile,
  type Page,
  type ProfileChanges,
  type Review,
  type ReviewCard,
  type ReviewSearch,
  type SampleLesson,
  type Search,
  type Teacher,
  type TeacherCard,
} from './teacher.schemas.js';
import { IdDocumentsService } from './id-documents.service.js';
import {
  type ProfileWithPerson,
  type Sample,
  TeachersRepository,
} from './teachers.repository.js';

type Content = Pick<ProfileWithPerson, 'bio' | 'yearsExperience'> & {
  subjects: unknown[];
};
type Decision = { approve: true } | { approve: false; reason: string };

/** What the page itself needs. An approved page can never lose these. */
function missing({ bio, yearsExperience, subjects }: Content): Missing[] {
  return [
    ...(bio.length < BIO_MIN ? (['bio'] as const) : []),
    ...(yearsExperience === null ? (['yearsExperience'] as const) : []),
    ...(subjects.length === 0 ? (['subjects'] as const) : []),
  ];
}

/** What the review needs as well: an ID document and a ready sample lesson. */
function missingForReview(
  profile: ProfileWithPerson,
  sample: Sample | null,
): Missing[] {
  return [
    ...missing(profile),
    ...(profile.idDocumentKey ? [] : (['idDocument'] as const)),
    ...(sample?.state === 'ready' ? [] : (['sampleLesson'] as const)),
  ];
}

const waiting = (status: ProfileWithPerson['status']) =>
  status === 'draft' || status === 'rejected';
const sent = () =>
  apiError(409, 'already_submitted', 'Already sent for approval');
const toSample = (sample: Sample | null): SampleLesson | null => {
  if (!sample) return null;
  const { state: _, ...lesson } = sample;
  return lesson;
};

export const ID_DECIDED_DAYS = 30;
export const ID_UNSENT_DAYS = 90;

const idDocument = (profile: ProfileWithPerson) =>
  profile.idDocumentKey && profile.idDocumentUploadedAt
    ? {
        contentType: profile.idDocumentType ?? '',
        uploadedAt: profile.idDocumentUploadedAt.toISOString(),
      }
    : null;

const incomplete = (fields: Missing[]) =>
  apiError(400, 'profile_incomplete', 'Fill in the missing parts first', {
    missing: fields,
  });

@Injectable()
export class TeachersService {
  private readonly logger = new Logger(TeachersService.name);

  constructor(
    private readonly teachers: TeachersRepository,
    private readonly photos: PhotosService,
    private readonly limits: LimitsService,
    private readonly subjects: SubjectsService,
    private readonly documents: IdDocumentsService,
    private readonly emails: EmailsService,
  ) {}

  async search(search: Search) {
    const found = await this.teachers.search({
      ...search,
      limit: search.limit + 1,
    });
    const page = found.slice(0, search.limit);
    return {
      items: page.map((profile) => this.card(profile)),
      nextCursor: found.length > page.length ? page[page.length - 1].id : null,
    };
  }

  async get(id: string): Promise<Teacher> {
    const profile = await this.teachers.findVisible(id);
    if (!profile) throw new NotFoundException();
    return { ...this.card(profile), bio: profile.bio };
  }

  async mine(user: User): Promise<MyProfile> {
    return this.own(await this.teachers.ofUser(user.id));
  }

  /** Changes to an approved profile are live at once, but it can never become incomplete. */
  async update(user: User, changes: ProfileChanges): Promise<MyProfile> {
    const profile = await this.teachers.ofUser(user.id);
    if (changes.subjects) {
      // A hidden subject can't be picked, but a teacher who has it may keep it.
      const known = new Set(
        [...(await this.subjects.offered()), ...profile.subjects].map(
          ({ id }) => id,
        ),
      );
      if (!changes.subjects.every((id) => known.has(id)))
        throw new BadRequestException('Unknown subject');
    }
    const gaps = missing({ ...profile, ...changes });
    if (!waiting(profile.status) && gaps.length) throw incomplete(gaps);
    const { subjects, ...rest } = changes;
    // If it was sent or reviewed in the meantime, the check above no longer holds.
    const saved = await this.teachers.update(profile.id, rest, {
      subjects,
      whileStatus: [profile.status],
    });
    if (!saved) return this.update(user, changes);
    return this.mine(user);
  }

  async submit(user: User): Promise<MyProfile> {
    assertVerified(user);
    const profile = await this.teachers.ofUser(user.id);
    if (!waiting(profile.status)) throw sent();
    const gaps = missingForReview(profile, await this.teachers.sample(profile));
    if (gaps.length) throw incomplete(gaps);
    // The same document and sample as checked above, or nothing changes.
    const done = await this.teachers.update(
      profile.id,
      { status: 'pending', submittedAt: new Date(), rejectionReason: null },
      { whileStatus: ['draft', 'rejected'] },
    );
    if (!done) throw sent();
    return this.mine(user);
  }

  async startIdDocument(
    user: User,
    upload: Parameters<IdDocumentsService['createUpload']>[1],
  ) {
    assertVerified(user);
    const profile = await this.teachers.ofUser(user.id);
    if (!waiting(profile.status)) throw sent();
    await this.limits.take({
      key: `id-document-hour:${user.id}`,
      max: 20,
      seconds: 3600,
    });
    return this.documents.createUpload(user.id, upload);
  }

  /** Replaces the ID document before the page is sent. The old file is deleted. */
  async setIdDocument(user: User, key: string): Promise<MyProfile> {
    assertVerified(user);
    const profile = await this.teachers.ofUser(user.id);
    if (!waiting(profile.status)) throw sent();
    const kept = await this.documents.keep(user.id, profile.id, key);
    const saved = await this.teachers.update(
      profile.id,
      {
        idDocumentKey: kept.key,
        idDocumentType: kept.contentType,
        idDocumentUploadedAt: new Date(),
      },
      // Another upload or a send in the meantime: this one loses, so no file is left unnamed.
      {
        whileStatus: ['draft', 'rejected'],
        whileIdDocumentKey: profile.idDocumentKey,
      },
    );
    // A file that fails to go here is no longer named, and the nightly job deletes it.
    await this.documents
      .delete(saved ? profile.idDocumentKey : kept.key)
      .catch((error: Error) =>
        this.logger.error(`An ID document was not deleted: ${error.name}`),
      );
    if (!saved) throw sent();
    return this.mine(user);
  }

  /** One of the teacher's own ready lessons, for the admin to play. */
  async setSampleLesson(user: User, lessonId: string): Promise<MyProfile> {
    const profile = await this.teachers.ofUser(user.id);
    if (!waiting(profile.status)) throw sent();
    const sample = await this.teachers.sample({
      ...profile,
      sampleLessonId: lessonId,
    });
    if (sample?.state !== 'ready')
      throw apiError(
        400,
        'invalid_sample_lesson',
        'Choose one of your own lessons that is ready',
      );
    const saved = await this.teachers.update(
      profile.id,
      { sampleLessonId: lessonId },
      { whileStatus: ['draft', 'rejected'] },
    );
    if (!saved) throw sent();
    return this.mine(user);
  }

  async sampleChoices(user: User, page: Page) {
    const profile = await this.teachers.ofUser(user.id);
    const found = await this.teachers.readyLessons(profile.id, {
      ...page,
      limit: page.limit + 1,
    });
    const items = found.slice(0, page.limit);
    return {
      items: items.map(toSample),
      nextCursor:
        found.length > items.length ? items[items.length - 1].id : null,
    };
  }

  async startPhoto(
    user: User,
    upload: Parameters<PhotosService['createUpload']>[1],
  ) {
    assertVerified(user);
    await this.limits.take({
      key: `photo-hour:${user.id}`,
      max: 20,
      seconds: 3600,
    });
    return this.photos.createUpload(user.id, upload);
  }

  async setPhoto(user: User, key: string): Promise<MyProfile> {
    assertVerified(user);
    const photoId = await this.photos.publish(user.id, key);
    return this.replacePhoto(user, photoId);
  }

  removePhoto(user: User): Promise<MyProfile> {
    return this.replacePhoto(user, null);
  }

  private async replacePhoto(user: User, photoId: string | null) {
    const { id, photoId: old } = await this.teachers.ofUser(user.id);
    await this.teachers.update(id, { photoId });
    await this.photos.remove(old);
    return this.mine(user);
  }

  /** For admins: teachers by state, oldest sent first. */
  async reviews(search: ReviewSearch) {
    const found = await this.teachers.reviews({
      ...search,
      limit: search.limit + 1,
    });
    const page = found.slice(0, search.limit);
    const last = page[page.length - 1];
    return {
      items: page.map((profile) => this.reviewCard(profile)),
      nextCursor:
        found.length > page.length
          ? `${last.submittedAt!.toISOString()}_${last.id}`
          : null,
    };
  }

  async review(id: string): Promise<Review> {
    const profile = await this.teachers.findById(id);
    if (!profile) throw new NotFoundException();
    return {
      ...this.reviewCard(profile),
      photo: this.photos.urls(profile.photoId),
      bio: profile.bio,
      school: profile.school,
      yearsExperience: profile.yearsExperience,
      rejectionReason: profile.rejectionReason,
      reviewedAt: profile.reviewedAt?.toISOString() ?? null,
      idDocument: idDocument(profile),
      sampleLesson: toSample(await this.teachers.sample(profile)),
      courses: await this.teachers.coursesOf(id),
    };
  }

  /** Every view is recorded with the admin who asked, before the link is given. */
  async idDocumentLink(admin: User, id: string) {
    const profile = await this.teachers.findById(id);
    // A draft was never sent: its document is not for admins to see.
    if (!profile?.idDocumentKey || profile.status === 'draft')
      throw new NotFoundException();
    const key = profile.idDocumentKey;
    await this.teachers.record(admin.id, 'teacher.id-viewed', {
      profileId: id,
    });
    return this.documents.viewLink(key);
  }

  /**
   * Approves or rejects a page that is waiting, records who decided, and emails the teacher. A
   * page that is not waiting any more is left as it is. Never changes the teacher's courses.
   */
  async decide(admin: User, id: string, decision: Decision): Promise<Review> {
    const profile = await this.teachers.findById(id);
    if (!profile) throw new NotFoundException();
    const status = decision.approve ? 'approved' : 'rejected';
    const reason = decision.approve ? null : decision.reason;
    const done = await this.teachers.update(
      id,
      {
        status,
        rejectionReason: reason,
        reviewedAt: new Date(),
        reviewedBy: admin.id,
      },
      {
        whileStatus: ['pending'],
        alongside: (tx) =>
          this.teachers.record(
            admin.id,
            `teacher.${status}`,
            { profileId: id, ...(reason && { reason }) },
            tx,
          ),
      },
    );
    if (!done)
      throw apiError(
        409,
        'not_pending',
        'This page is not waiting for a decision',
      );
    const url = `${env().WEB_URL}/${profile.locale}/account/teacher-page`;
    // The decision stands even if the queue fails: a retry would only get 409.
    await this.emails
      .send(
        profile.email,
        profile.locale,
        decision.approve
          ? { kind: 'teacher-approved', url }
          : { kind: 'teacher-rejected', reason: decision.reason, url },
      )
      .catch((error: Error) =>
        this.logger.error(`The ${status} email was not queued: ${error.name}`),
      );
    return this.review(id);
  }

  /** Once a day (media design §6): 30 days after the decision, 90 after an upload never sent. */
  async deleteExpiredIdDocuments(now = new Date()): Promise<number> {
    let deleted = 0;
    for (const { id, key } of await this.teachers.expiredDocuments(
      now,
      ID_DECIDED_DAYS,
      ID_UNSENT_DAYS,
    )) {
      try {
        // The row first: a file it no longer names is swept below, tomorrow at the latest.
        if (!(await this.teachers.forgetDocument(id, key!))) continue;
        await this.documents.delete(key);
        deleted++;
      } catch (error) {
        this.logger.error(
          `An ID document was not deleted: ${(error as Error).name}`,
        );
      }
    }
    const sweep = (
      prefix: string,
      keep: (keys: string[]) => Promise<Set<string>>,
    ) =>
      this.documents.deleteOld(prefix, keep).catch((error: Error) => {
        this.logger.error(`Sweeping ${prefix} failed: ${error.name}`);
        return 0;
      });
    const abandoned = await sweep('incoming/', () =>
      Promise.resolve(new Set()),
    );
    const unnamed = await sweep('documents/', (keys) =>
      this.teachers.namedDocuments(keys),
    );
    return deleted + abandoned + unnamed;
  }

  private reviewCard(profile: ProfileWithPerson): ReviewCard {
    return {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      status: profile.status,
      subjects: profile.subjects,
      submittedAt: profile.submittedAt?.toISOString() ?? null,
    };
  }

  private card(profile: ProfileWithPerson): TeacherCard {
    const { id, name, school, yearsExperience, subjects } = profile;
    return {
      id,
      name,
      photo: this.photos.urls(profile.photoId),
      school,
      yearsExperience,
      subjects,
    };
  }

  private async own(profile: ProfileWithPerson): Promise<MyProfile> {
    const sample = await this.teachers.sample(profile);
    return {
      ...this.card(profile),
      bio: profile.bio,
      status: profile.status,
      rejectionReason: profile.rejectionReason,
      idDocument: idDocument(profile),
      sampleLesson: toSample(sample),
      // Once sent, the document and the sample are not the teacher's to change.
      missing: waiting(profile.status)
        ? missingForReview(profile, sample)
        : missing(profile),
    };
  }
}
