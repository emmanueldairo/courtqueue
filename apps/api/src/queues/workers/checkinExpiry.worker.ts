import { Worker } from 'bullmq';
import { eq } from 'drizzle-orm';
import { env } from '../../config/env';
import { getRedis } from '../../redis/client';
import { db } from '../../db/client';
import { queue_entries } from '../../db/schema';
import { logViolation, applyCooldownIfNeeded } from '../../services/violation.service';
import { enqueueNotifyNextUser } from '../index';
import { VIOLATION_TYPE, QUEUE_STATUS } from '@courtqueue/shared';

function bullConnection() {
  const url = new URL(env.REDIS_URL.startsWith('redis://') ? env.REDIS_URL : `redis://${env.REDIS_URL}`);
  return { host: url.hostname, port: Number(url.port) || 6379, maxRetriesPerRequest: null, enableReadyCheck: false };
}

export function startExpiryWorker() {
  const worker = new Worker(
    'checkin-expiry',
    async (job) => {
      const { queueEntryId, courtId, userId } = job.data as {
        queueEntryId: string;
        courtId: string;
        userId: string;
      };

      const entry = await db.query.queue_entries.findFirst({
        where: eq(queue_entries.id, queueEntryId),
      });

      // Idempotency guard: exit early if user already checked in
      if (!entry || entry.status !== QUEUE_STATUS.NOTIFIED) return;

      // Mark expired
      await db.update(queue_entries)
        .set({ status: 'expired' })
        .where(eq(queue_entries.id, queueEntryId));

      // Remove from Redis queue
      const redis = getRedis();
      await redis.zrem(`queue:${courtId}`, userId);

      // Log violation
      await logViolation(userId, courtId, VIOLATION_TYPE.NO_SHOW, {
        queueEntryId,
        expiredAt: new Date().toISOString(),
      });

      // Apply cooldown if threshold reached
      await applyCooldownIfNeeded(userId);

      // Advance queue
      await enqueueNotifyNextUser(courtId);
    },
    { connection: bullConnection() }
  );

  worker.on('failed', (job, err) => {
    console.error(`[expiry-worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}
