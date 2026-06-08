import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import { env } from './config/env';
import { authRoutes } from './routes/auth';
import { courtRoutes } from './routes/courts';
import { queueRoutes } from './routes/queue';
import { startNotifyWorker } from './queues/workers/notifyNextUser.worker';
import { startExpiryWorker } from './queues/workers/checkinExpiry.worker';
import { startQrRotationWorker } from './queues/workers/qrRotation.worker';
import { scheduleQrRotation } from './queues/index';

const app = Fastify({ logger: true });

async function main() {
  await app.register(cors, { origin: true });
  await app.register(sensible);

  app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

  // Dev shortcuts
  if (env.NODE_ENV !== 'production') {
    const { enqueueNotifyNextUser } = await import('./queues/index');
    const { db } = await import('./db/client');
    const { courts } = await import('./db/schema');
    const { eq } = await import('drizzle-orm');

    app.post('/dev/notify/:courtId', async (req, reply) => {
      const { courtId } = req.params as { courtId: string };
      await enqueueNotifyNextUser(courtId);
      return reply.send({ ok: true });
    });

    app.get('/dev/courts/:courtId/qr-token', async (req, reply) => {
      const { courtId } = req.params as { courtId: string };
      const [court] = await db.select({ qr_token: courts.qr_token }).from(courts).where(eq(courts.id, courtId));
      if (!court) return reply.code(404).send({ error: 'Court not found' });
      return reply.send({ qr_token: court.qr_token });
    });
  }

  await app.register(authRoutes);
  await app.register(courtRoutes);
  await app.register(queueRoutes);

  // Start BullMQ workers
  startNotifyWorker();
  startExpiryWorker();
  startQrRotationWorker();
  await scheduleQrRotation();

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
  console.log(`CourtQueue API running on port ${env.PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
