import { BullModule, InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { CoursesModule } from '../courses/courses.module.js';
import { LessonsService } from '../courses/lessons.service.js';
import { UsersRepository } from '../users/users.repository.js';

const QUEUE = 'maintenance';
export const UNVERIFIED_DAYS = 30;
/** Every night, one after the other. */
const JOBS = {
  'delete-unverified-accounts': '0 2 * * *',
  'close-unfinished-lessons': '30 2 * * *',
};

/** Runs each daily clean-up once, however many copies of the API there are. */
@Injectable()
class MaintenanceSchedule implements OnApplicationBootstrap {
  private readonly logger = new Logger('Maintenance');

  constructor(@InjectQueue(QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap() {
    for (const [name, pattern] of Object.entries(JOBS))
      await this.queue
        .upsertJobScheduler(
          name,
          { pattern },
          { name, opts: { removeOnComplete: 30, removeOnFail: 30 } },
        )
        .catch((error: Error) =>
          this.logger.error(`${name} not scheduled: ${error.message}`),
        );
  }
}

@Processor(QUEUE)
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger('Maintenance');

  constructor(
    private readonly users: UsersRepository,
    private readonly lessons: LessonsService,
  ) {
    super();
  }

  async process({ name }: Pick<Job, 'name'>): Promise<void> {
    if (name === 'close-unfinished-lessons') {
      const closed = await this.lessons.closeUnfinished();
      this.logger.log(`Closed ${closed} lessons whose file never arrived`);
      return;
    }
    const count = await this.users.deleteUnverifiedBefore(
      new Date(Date.now() - UNVERIFIED_DAYS * 86_400_000),
    );
    this.logger.log(
      `Deleted ${count} accounts that never verified their email`,
    );
  }
}

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE }), CoursesModule],
  providers: [MaintenanceSchedule, MaintenanceProcessor],
})
export class MaintenanceModule {}
