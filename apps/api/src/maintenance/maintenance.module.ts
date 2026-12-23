import { BullModule, InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { UsersRepository } from '../users/users.repository.js';

const QUEUE = 'maintenance';
export const UNVERIFIED_DAYS = 30;

/** Runs the daily clean-up once, however many copies of the API there are. */
@Injectable()
class MaintenanceSchedule implements OnApplicationBootstrap {
  private readonly logger = new Logger('Maintenance');

  constructor(@InjectQueue(QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap() {
    await this.queue
      .upsertJobScheduler(
        'delete-unverified-accounts',
        { pattern: '0 2 * * *' },
        {
          name: 'delete-unverified-accounts',
          opts: { removeOnComplete: 30, removeOnFail: 30 },
        },
      )
      .catch((error: Error) =>
        this.logger.error(`Clean-up not scheduled: ${error.message}`),
      );
  }
}

@Processor(QUEUE)
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger('Maintenance');

  constructor(private readonly users: UsersRepository) {
    super();
  }

  async process(): Promise<void> {
    const count = await this.users.deleteUnverifiedBefore(
      new Date(Date.now() - UNVERIFIED_DAYS * 86_400_000),
    );
    this.logger.log(
      `Deleted ${count} accounts that never verified their email`,
    );
  }
}

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE })],
  providers: [MaintenanceSchedule, MaintenanceProcessor],
})
export class MaintenanceModule {}
