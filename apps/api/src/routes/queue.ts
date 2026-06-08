import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth';
import { JoinQueueSchema, CheckInSchema } from '@courtqueue/shared';
import { joinQueue, leaveQueue, getQueuePosition } from '../services/queue.service';
import { db } from '../db/client';
import { queue_entries, sessions } from '../db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { getRedis } from '../redis/client';
import { QUEUE_STATUS, DEFAULT_MAX_SESSION_SECONDS } from '@courtqueue/shared';
import { enqueueNotifyNextUser } from '../queues/index';

export async function queueRoutes(app: FastifyInstance) {
  // Join a queue
  app.post('/queue/join', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = JoinQueueSchema.parse(req.body);
    const result = await joinQueue(req.user.sub, body.court_id, body.party_size, body.session_token);
    if (!result.success) {
      return reply.code(400).send({ error: result.error, code: 'JOIN_FAILED' });
    }
    return reply.code(201).send({ position: result.position, court_id: body.court_id });
  });

  // Leave a queue
  app.delete('/queue/leave', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = req.body as { court_id: string };
    const left = await leaveQueue(req.user.sub, body.court_id);
    if (!left) return reply.code(404).send({ error: 'No active queue entry found' });
    return reply.send({ ok: true });
  });

  // Get position in queue
  app.get('/queue/:courtId/position', { preHandler: [requireAuth] }, async (req, reply) => {
    const { courtId } = req.params as { courtId: string };
    const pos = await getQueuePosition(req.user.sub, courtId);
    if (!pos) return reply.code(404).send({ error: 'Not in queue', code: 'NOT_IN_QUEUE' });
    return reply.send(pos);
  });

  // SSE: live position stream
  app.get('/queue/:courtId/stream', { preHandler: [requireAuth] }, async (req, reply) => {
    const { courtId } = req.params as { courtId: string };
    const userId = req.user.sub;

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.flushHeaders();

    const send = async () => {
      const pos = await getQueuePosition(userId, courtId);
      reply.raw.write(`data: ${JSON.stringify(pos ?? { in_queue: false })}\n\n`);
    };

    await send();
    const interval = setInterval(send, 10_000);

    req.raw.on('close', () => {
      clearInterval(interval);
      reply.raw.end();
    });
  });

  // Check in
  app.post('/queue/checkin', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = CheckInSchema.parse(req.body);
    const userId = req.user.sub;
    const redis = getRedis();

    // Atomically GET and DEL the session token (prevents replay)
    const tokenOwner = await redis.getdel(`session_token:${body.session_token}`);
    if (!tokenOwner || tokenOwner !== userId) {
      return reply.code(401).send({ error: 'Invalid or expired session token', code: 'INVALID_SESSION_TOKEN' });
    }

    const entry = await db.query.queue_entries.findFirst({
      where: and(
        eq(queue_entries.user_id, userId),
        eq(queue_entries.court_id, body.court_id),
        inArray(queue_entries.status, [QUEUE_STATUS.NOTIFIED])
      ),
    });

    if (!entry) {
      return reply.code(400).send({ error: 'No pending check-in found', code: 'NOT_NOTIFIED' });
    }

    if (entry.checkin_deadline && entry.checkin_deadline < new Date()) {
      return reply.code(400).send({ error: 'Check-in window expired', code: 'DEADLINE_PASSED' });
    }

    await db.update(queue_entries)
      .set({ status: 'checked_in' })
      .where(eq(queue_entries.id, entry.id));

    const [session] = await db.insert(sessions).values({
      court_id: body.court_id,
      user_id: userId,
      queue_entry_id: entry.id,
    }).returning();

    // Mark court as occupied
    await redis.set(`court:occupied:${body.court_id}`, '1', 'EX', DEFAULT_MAX_SESSION_SECONDS);

    return reply.code(201).send({ session_id: session.id, court_id: body.court_id });
  });

  // End session
  app.post('/session/:sessionId/end', { preHandler: [requireAuth] }, async (req, reply) => {
    const { sessionId } = req.params as { sessionId: string };
    const userId = req.user.sub;

    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, sessionId),
    });

    if (!session || session.user_id !== userId) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    await db.update(sessions)
      .set({ ended_at: new Date() })
      .where(eq(sessions.id, sessionId));

    await db.update(queue_entries)
      .set({ status: 'completed' })
      .where(eq(queue_entries.id, session.queue_entry_id));

    const redis = getRedis();
    await redis.del(`court:occupied:${session.court_id}`);
    await enqueueNotifyNextUser(session.court_id);

    return reply.send({ ok: true });
  });
}
