import { eq, and, inArray } from 'drizzle-orm';
import crypto from 'crypto';
import { db } from '../db/client';
import { queue_entries, courts } from '../db/schema';
import { getRedis } from '../redis/client';
import { QUEUE_STATUS } from '@courtqueue/shared';
import { checkUserEligibility } from './user.service';

// Lua script: atomically checks capacity + duplicate, then ZADDs
const JOIN_QUEUE_SCRIPT = `
local key = KEYS[1]
local userId = ARGV[1]
local score = ARGV[2]
local maxSize = tonumber(ARGV[3])
if redis.call('ZSCORE', key, userId) then
  return {err = 'ALREADY_IN_QUEUE'}
end
if redis.call('ZCARD', key) >= maxSize then
  return {err = 'QUEUE_FULL'}
end
redis.call('ZADD', key, score, userId)
return 1
`;

export async function joinQueue(
  userId: string,
  courtId: string,
  partySize: number,
  sessionToken: string
): Promise<{ success: boolean; position?: number; error?: string }> {
  // Eligibility
  const eligibility = await checkUserEligibility(userId);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason };
  }

  const court = await db.query.courts.findFirst({ where: eq(courts.id, courtId) });
  if (!court || !court.is_active) {
    return { success: false, error: 'Court not found or inactive' };
  }

  const redis = getRedis();
  const lockKey = `lock:queue:${courtId}`;
  const lockVal = crypto.randomUUID();
  const queueKey = `queue:${courtId}`;

  // Acquire distributed lock
  const acquired = await redis.set(lockKey, lockVal, 'EX', 5, 'NX');
  if (!acquired) {
    return { success: false, error: 'Queue is busy, retry in a moment' };
  }

  try {
    const joinedAt = Date.now();
    // Atomic Lua: check duplicate + capacity → ZADD
    await redis.eval(
      JOIN_QUEUE_SCRIPT, 1, queueKey,
      userId, String(joinedAt), String(court.max_queue_size)
    );

    // Get position (0-indexed → +1)
    const rank = await redis.zrank(queueKey, userId);
    const position = (rank ?? 0) + 1;

    // Persist to PostgreSQL
    await db.insert(queue_entries).values({
      court_id: courtId,
      user_id: userId,
      position,
      party_size: partySize,
      status: 'waiting',
      joined_at: new Date(joinedAt),
      session_token: sessionToken,
    });

    return { success: true, position };
  } catch (err: unknown) {
    // Compensate: remove from Redis if PG failed
    await redis.zrem(queueKey, userId).catch(() => {});
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('ALREADY_IN_QUEUE')) return { success: false, error: 'Already in queue' };
    if (msg.includes('QUEUE_FULL')) return { success: false, error: 'Queue is full' };
    throw err;
  } finally {
    // Release lock only if we still own it
    const current = await redis.get(lockKey);
    if (current === lockVal) await redis.del(lockKey);
  }
}

export async function leaveQueue(userId: string, courtId: string): Promise<boolean> {
  const redis = getRedis();
  await redis.zrem(`queue:${courtId}`, userId);
  const entry = await db.query.queue_entries.findFirst({
    where: and(
      eq(queue_entries.user_id, userId),
      eq(queue_entries.court_id, courtId),
      inArray(queue_entries.status, [QUEUE_STATUS.WAITING, QUEUE_STATUS.NOTIFIED])
    ),
  });
  if (!entry) return false;
  await db.update(queue_entries)
    .set({ status: 'completed' })
    .where(eq(queue_entries.id, entry.id));
  return true;
}

export async function getQueuePosition(userId: string, courtId: string) {
  const redis = getRedis();
  const rank = await redis.zrank(`queue:${courtId}`, userId);
  const queueLength = await redis.zcard(`queue:${courtId}`);
  if (rank === null) return null;

  const position = rank + 1;
  const estimatedWaitMinutes = Math.max(0, (position - 1) * 25); // rough 25 min/group estimate

  const entry = await db.query.queue_entries.findFirst({
    where: and(
      eq(queue_entries.user_id, userId),
      eq(queue_entries.court_id, courtId),
      inArray(queue_entries.status, [QUEUE_STATUS.WAITING, QUEUE_STATUS.NOTIFIED])
    ),
  });

  return {
    position,
    queue_length: queueLength,
    estimated_wait_minutes: estimatedWaitMinutes,
    status: entry?.status ?? 'waiting',
    checkin_deadline: entry?.checkin_deadline?.toISOString() ?? null,
  };
}

export async function getFirstInQueue(courtId: string): Promise<string | null> {
  const redis = getRedis();
  const result = await redis.zrange(`queue:${courtId}`, 0, 0);
  return result[0] ?? null;
}
