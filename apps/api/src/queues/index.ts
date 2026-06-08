import { Queue } from 'bullmq';
import { env } from '../config/env';

// BullMQ bundles its own ioredis — pass raw options, not our ioredis instance
function bullConnection() {
  const url = new URL(env.REDIS_URL.startsWith('redis://') ? env.REDIS_URL : `redis://${env.REDIS_URL}`);
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

export const notificationQueue = new Queue('court-notifications', { connection: bullConnection() });
export const expiryQueue = new Queue('checkin-expiry', { connection: bullConnection() });
export const qrRotationQueue = new Queue('qr-rotation', { connection: bullConnection() });

export async function scheduleQrRotation() {
  await qrRotationQueue.upsertJobScheduler(
    'qr-rotate-all',
    { every: 5 * 60 * 1000 },
    { name: 'rotate', data: {} }
  );
}

export async function enqueueNotifyNextUser(courtId: string) {
  await notificationQueue.add('notify-next', { courtId });
}

export async function enqueueCheckinExpiry(
  queueEntryId: string,
  courtId: string,
  userId: string,
  delayMs: number
) {
  await expiryQueue.add(
    'expire',
    { queueEntryId, courtId, userId },
    { delay: delayMs, jobId: `expire:${queueEntryId}` }
  );
}
