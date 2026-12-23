import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { apiError } from '../common/api-error.js';
import { PhotosService } from '../files/photos.service.js';
import { LimitsService } from '../limits/limits.service.js';
import { SubjectsService } from '../subjects/subjects.service.js';
import type { User } from '../users/user.js';
import {
  BIO_MIN,
  type Missing,
  type MyProfile,
  type ProfileChanges,
  type Search,
  type Teacher,
  type TeacherCard,
} from './teacher.schemas.js';
import {
  type ProfileWithPerson,
  TeachersRepository,
} from './teachers.repository.js';

type Content = Pick<ProfileWithPerson, 'bio' | 'yearsExperience'> & {
  subjects: unknown[];
};

function missing({ bio, yearsExperience, subjects }: Content): Missing[] {
  return [
    ...(bio.length < BIO_MIN ? (['bio'] as const) : []),
    ...(yearsExperience === null ? (['yearsExperience'] as const) : []),
    ...(subjects.length === 0 ? (['subjects'] as const) : []),
  ];
}

const incomplete = (fields: Missing[]) =>
  apiError(400, 'profile_incomplete', 'Fill in the missing parts first', {
    missing: fields,
  });

@Injectable()
export class TeachersService {
  constructor(
    private readonly teachers: TeachersRepository,
    private readonly photos: PhotosService,
    private readonly limits: LimitsService,
    private readonly subjects: SubjectsService,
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
    const waiting = profile.status === 'draft' || profile.status === 'rejected';
    if (!waiting && gaps.length) throw incomplete(gaps);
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
    verified(user);
    const profile = await this.teachers.ofUser(user.id);
    const gaps = missing(profile);
    if (gaps.length) throw incomplete(gaps);
    const sent = await this.teachers.update(
      profile.id,
      { status: 'pending', submittedAt: new Date(), rejectionReason: null },
      { whileStatus: ['draft', 'rejected'] },
    );
    if (!sent)
      throw apiError(409, 'already_submitted', 'Already sent for approval');
    return this.mine(user);
  }

  async startPhoto(
    user: User,
    upload: Parameters<PhotosService['createUpload']>[1],
  ) {
    verified(user);
    await this.limits.take({
      key: `photo-hour:${user.id}`,
      max: 20,
      seconds: 3600,
    });
    return this.photos.createUpload(user.id, upload);
  }

  async setPhoto(user: User, key: string): Promise<MyProfile> {
    verified(user);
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

  /** Used from the command line for now. E06 adds the ID check, the sample lesson and the admin page. */
  async review(
    userId: string,
    decision: { approve: true } | { approve: false; reason: string },
  ): Promise<void> {
    const profile = await this.teachers.ofUser(userId);
    const done = await this.teachers.update(
      profile.id,
      {
        status: decision.approve ? 'approved' : 'rejected',
        rejectionReason: decision.approve ? null : decision.reason,
        reviewedAt: new Date(),
      },
      { whileStatus: ['pending'] },
    );
    if (!done) throw new Error('This profile is not waiting for approval');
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

  private own(profile: ProfileWithPerson): MyProfile {
    return {
      ...this.card(profile),
      bio: profile.bio,
      status: profile.status,
      rejectionReason: profile.rejectionReason,
      missing: missing(profile),
    };
  }
}

function verified(user: User) {
  if (!user.emailVerified)
    throw apiError(403, 'email_unverified', 'Verify your email first');
}
