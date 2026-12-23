import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { gt, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { playCounts } from '../database/schema.js';
import { clientNetwork, LimitsService } from '../limits/limits.service.js';
import type { PlayReport, PlaySummary } from './learning.schemas.js';

/** The target for sound on slow 4G (docs/architecture/media-and-performance.md). */
const FAST_MS = 3000;

/** Counts how lessons start playing, without saying who played what (OKR-5). */
@Injectable()
export class PlayCountsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly limits: LimitsService,
  ) {}

  async add({ version, startedAfterMs }: PlayReport, ip: string | undefined) {
    // High, because a whole mobile network can share one address. Beyond it reports are dropped.
    const wait = await this.limits.tryTake({
      key: `play-reports:${clientNetwork(ip)}`,
      max: 3000,
      seconds: 3600,
    });
    if (wait > 0) return;
    const outcome =
      startedAfterMs === null
        ? 'failed'
        : startedAfterMs <= FAST_MS
          ? 'fast'
          : 'slow';
    await this.db
      .insert(playCounts)
      .values({ day: day(0), version, outcome, plays: 1 })
      .onConflictDoUpdate({
        target: [playCounts.day, playCounts.version, playCounts.outcome],
        set: { plays: sql`${playCounts.plays} + 1` },
      });
  }

  async summary(days: number): Promise<PlaySummary> {
    const rows = await this.db
      .select({
        outcome: playCounts.outcome,
        plays: sql<number>`sum(${playCounts.plays})::int`,
      })
      .from(playCounts)
      .where(gt(playCounts.day, day(days)))
      .groupBy(playCounts.outcome);
    const of = (outcome: string) =>
      rows.find((row) => row.outcome === outcome)?.plays ?? 0;
    const [fast, slow, failed] = [of('fast'), of('slow'), of('failed')];
    return { days, plays: fast + slow + failed, fast, slow, failed };
  }
}

const day = (ago: number) =>
  new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
