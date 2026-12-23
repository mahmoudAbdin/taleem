import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { tooManyAttempts } from '../common/api-error.js';
import { env } from '../config/env.js';

export interface Limit {
  /** What is counted, for example `resend-hour:<user id>`. */
  key: string;
  max: number;
  seconds: number;
}

/** Counts every key, then says how long to wait (0: go ahead). A refused attempt isn't counted. */
const TAKE = `
local wait = 0
for i, key in ipairs(KEYS) do
  if tonumber(redis.call('GET', key) or '0') >= tonumber(ARGV[i * 2 - 1]) then
    wait = math.max(wait, redis.call('TTL', key), 1)
  end
end
if wait > 0 then return wait end
for i, key in ipairs(KEYS) do
  if redis.call('INCR', key) == 1 then redis.call('EXPIRE', key, ARGV[i * 2]) end
end
return 0`;

const GIVE_BACK = `
if tonumber(redis.call('GET', KEYS[1]) or '0') > 0 then redis.call('DECR', KEYS[1]) end`;

/**
 * Growing waits after wrong passwords. The attempt is counted before the password is checked, so
 * many guesses sent at once can't slip through; a correct password clears the count.
 * From the 5th attempt: 1 minute, then 2, 4, 8, and at most 15.
 */
const BACKOFF = `
local wait = redis.call('TTL', KEYS[2])
if wait > 0 then return wait end
local count = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], 3600)
if count >= 5 then
  redis.call('SET', KEYS[2], '1', 'EX', math.min(900, 60 * 2 ^ math.min(count - 5, 10)))
end
return 0`;

/** Attempt limits, kept in Redis so they hold across several copies of the API. */
@Injectable()
export class LimitsService implements OnModuleDestroy {
  private readonly redis = new Redis(env().REDIS_URL, {
    keyPrefix: 'limits:',
    commandTimeout: 3000,
    maxRetriesPerRequest: 1,
  });

  constructor() {
    const logger = new Logger(LimitsService.name);
    this.redis.on('error', (error) => logger.warn(`Redis: ${error.message}`));
  }

  /** Counts an attempt against each limit. Throws 429 when one of them is used up. */
  async take(...limits: Limit[]): Promise<void> {
    const wait = await this.tryTake(...limits);
    if (wait > 0) throw tooManyAttempts(wait);
  }

  /** Like `take()`, but answers with the seconds to wait instead of throwing. */
  async tryTake(...limits: Limit[]): Promise<number> {
    const args = limits.flatMap(({ max, seconds }) => [max, seconds]);
    return (await this.redis.eval(
      TAKE,
      limits.length,
      ...limits.map(({ key }) => key),
      ...args,
    )) as number;
  }

  /** Uncounts an attempt that turned out to be fine. */
  async giveBack(key: string): Promise<void> {
    await this.redis.eval(GIVE_BACK, 1, key);
  }

  /** Counts a password attempt. Throws 429 while waiting. */
  async beginPassword(subject: string): Promise<void> {
    const wait = (await this.redis.eval(
      BACKOFF,
      2,
      `pw:${subject}`,
      `pw-wait:${subject}`,
    )) as number;
    if (wait > 0) throw tooManyAttempts(wait);
  }

  async passwordCorrect(subject: string): Promise<void> {
    await this.redis.del(`pw:${subject}`, `pw-wait:${subject}`);
  }

  async onModuleDestroy() {
    await this.redis.quit().catch(() => this.redis.disconnect());
  }
}

/** An IPv6 network counts as one address: a single client controls a whole /64. */
export function clientNetwork(ip: string | undefined): string {
  if (!ip) return 'unknown';
  const v4 = ip.replace(/^::ffff:/i, '');
  if (!v4.includes(':')) return v4;
  const [head, tail = ''] = v4.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = v4.includes('::')
    ? [
        ...left,
        ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'),
        ...right,
      ]
    : left;
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, '').toLowerCase())
    .join(':');
}
