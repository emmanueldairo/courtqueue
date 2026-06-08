import { Worker } from 'bullmq';
import { eq, and, inArray } from 'drizzle-orm';
import { env } from '../../config/env';
import { getRedis } from '../../redis/client';
import { db } from '../../db/client';
import { queue_entries, users } from '../../db/schema';
import { sendPushNotification } from '../../services/notification.service';
import { enqueueCheckinExpiry } from '../index';
import { QUEUE_STATUS, CHECKIN_WINDOW_SECONDS } from '@courtqueue/shared';
import { getFirstInQueue } from '../../services/queue.service';

function bullConnection() {
  const url = new URL(env.REDIS_URL.startsWith('redis://') ? env.REDIS_URL : `redis://${env.REDIS_URL}`);
  return { host: url.hostname, port: Number(url.port) || 6379, maxRetriesPerRequest: null, enableReadyCheck: false };
}

export function startNotifyWorker() {
  const worker = new Worker(
    'court-notifications',
    async (job) => {
      const { courtId } = job.data as { courtId: string };
      const userId = await getFirstInQueue(courtId);
      if (!userId) return;

      const entry = await db.query.queue_entries.findFirst({
        where: and(
          eq(queue_entries.user_id, userId),
          eq(queue_entries.court_id, courtId),
          inArray(queue_entries.status, [QUEUE_STATUS.WAITING])
        ),
      });
      if (!entry) return;

      const now = new Date();
      const checkinDeadline = new Date(now.getTime() + CHECKIN_WINDOW_SECONDS * 1000);

      await db.update(queue_entries)
        .set({ status: 'notified', notified_at: now, checkin_deadline: checkinDeadline })
        .where(eq(queue_entries.id, entry.id));

      const user = await db.query.users.findFirst({ where: eq(users.id, userId) });

      await sendPushNotification({
        userId,
        pushToken: user?.push_token ?? null,
        title: "It's your turn! 🎾",
        body: `Check in within 5 minutes or you'll lose your spot.`,
        data: { courtId, queueEntryId: entry.id },
      });

      await enqueueCheckinExpiry(entry.id, courtId, userId, CHECKIN_WINDOW_SECONDS * 1000);
    },
    { connection: bullConnection() }
  );

  worker.on('failed', (job, err) => {
    console.error(`[notify-worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}
