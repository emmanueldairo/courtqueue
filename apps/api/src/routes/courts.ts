import type { FastifyInstance } from 'fastify';
import { db } from '../db/client';
import { violations } from '../db/schema';
import { requireAuth } from '../middleware/auth';
import { CreateCourtSchema, CourtScanSchema } from '@courtqueue/shared';
import {
  createCourt, getActiveCourts, getCourtById, validateQrAndIssueSessionToken,
} from '../services/court.service';
import { logViolation } from '../services/violation.service';
import { VIOLATION_TYPE } from '@courtqueue/shared';
import { getQueuePosition } from '../services/queue.service';

export async function courtRoutes(app: FastifyInstance) {
  // Admin: create court
  app.post('/admin/courts', async (req, reply) => {
    const body = CreateCourtSchema.parse(req.body);
    const court = await createCourt(body);
    return reply.code(201).send(court);
  });

  // Public: list active courts
  app.get('/courts', async (_req, reply) => {
    const courtList = await getActiveCourts();
    return reply.send(courtList);
  });

  // Public: get single court
  app.get('/courts/:courtId', async (req, reply) => {
    const { courtId } = req.params as { courtId: string };
    const court = await getCourtById(courtId);
    if (!court) return reply.code(404).send({ error: 'Court not found' });
    return reply.send(court);
  });

  // Authenticated: scan QR and get session token
  app.post('/courts/:courtId/scan', { preHandler: [requireAuth] }, async (req, reply) => {
    const { courtId } = req.params as { courtId: string };
    const body = CourtScanSchema.parse(req.body);
    const userId = req.user.sub;

    const sessionToken = await validateQrAndIssueSessionToken(courtId, body.qr_token, userId);

    if (!sessionToken) {
      await logViolation(userId, courtId, VIOLATION_TYPE.INVALID_QR, {
        attempted_token: body.qr_token,
        ip: req.ip,
      }).catch(() => {});
      return reply.code(401).send({ error: 'Invalid or expired QR code', code: 'INVALID_QR' });
    }

    const court = await getCourtById(courtId);
    return reply.send({
      session_token: sessionToken,
      court_id: courtId,
      court_name: court?.name ?? '',
    });
  });

  // Authenticated: get queue info for a court
  app.get('/courts/:courtId/queue', { preHandler: [requireAuth] }, async (req, reply) => {
    const { courtId } = req.params as { courtId: string };
    const pos = await getQueuePosition(req.user.sub, courtId);
    if (!pos) return reply.send({ position: null, queue_length: 0, in_queue: false });
    return reply.send({ ...pos, in_queue: true });
  });
}
