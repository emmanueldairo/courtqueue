import { Worker } from 'bullmq';
import { env } from '../../config/env';
import { rotateCourtsQrTokens } from '../../services/court.service';

function bullConnection() {
  const url = new URL(env.REDIS_URL.startsWith('redis://') ? env.REDIS_URL : `redis://${env.REDIS_URL}`);
  return { host: url.hostname, port: Number(url.port) || 6379, maxRetriesPerRequest: null, enableReadyCheck: false };
}

export function startQrRotationWorker() {
  const worker = new Worker(
    'qr-rotation',
    async () => {
      await rotateCourtsQrTokens();
      console.log('[qr-rotation] tokens rotated at', new Date().toISOString());
    },
    { connection: bullConnection() }
  );

  worker.on('failed', (job, err) => {
    console.error(`[qr-rotation-worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}
