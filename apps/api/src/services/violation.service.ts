import { eq, and, gt, count } from 'drizzle-orm';
import { db } from '../db/client';
import { violations, users } from '../db/schema';
import { VIOLATION_TYPE, COOLDOWN_SECONDS, MAX_NO_SHOWS_24H } from '@courtqueue/shared';
import { getRedis } from '../redis/client';
import type { ViolationType } from '@courtqueue/shared';

export async function logViolation(
  userId: string,
  courtId: string,
  type: ViolationType,
  metadata: Record<string, unknown> = {}
) {
  await db.insert(violations).values({ user_id: userId, court_id: courtId, type, metadata });
}

export async function countRecentNoShows(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const result = await db
    .select({ count: count() })
    .from(violations)
    .where(
      and(
        eq(violations.user_id, userId),
        eq(violations.type, VIOLATION_TYPE.NO_SHOW),
        gt(violations.created_at, since)
      )
    );
  return result[0]?.count ?? 0;
}

export async function applyCooldownIfNeeded(userId: string): Promise<boolean> {
  const noShows = await countRecentNoShows(userId);
  if (noShows >= MAX_NO_SHOWS_24H) {
    const cooldownUntil = new Date(Date.now() + COOLDOWN_SECONDS * 1000);
    await db.update(users)
      .set({ status: 'cooldown', cooldown_until: cooldownUntil })
      .where(eq(users.id, userId));
    const redis = getRedis();
    await redis.set(`cooldown:${userId}`, '1', 'EX', COOLDOWN_SECONDS);
    return true;
  }
  return false;
}
