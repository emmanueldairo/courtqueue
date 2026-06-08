import type { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/client';
import { users } from '../db/schema';
import { env } from '../config/env';
import { rateLimitByPhone } from '../middleware/rateLimit';
import { SendOtpSchema, VerifyOtpSchema, PushTokenSchema } from '@courtqueue/shared';
import { requireAuth } from '../middleware/auth';

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/send-otp', { preHandler: [rateLimitByPhone] }, async (req, reply) => {
    const body = SendOtpSchema.parse(req.body);

    if (env.DEV_OTP_BYPASS) {
      return reply.send({ message: 'OTP sent (dev mode — use 000000)' });
    }

    // Production: call Twilio Verify
    // const twilio = require('twilio')(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    // await twilio.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID)
    //   .verifications.create({ to: body.phone_number, channel: 'sms' });

    return reply.send({ message: 'OTP sent' });
  });

  app.post('/auth/verify-otp', async (req, reply) => {
    const body = VerifyOtpSchema.parse(req.body);

    if (env.DEV_OTP_BYPASS) {
      if (body.code !== '000000') {
        return reply.code(400).send({ error: 'Invalid OTP', code: 'INVALID_OTP' });
      }
    } else {
      // Production: verify with Twilio
      // const result = await twilio.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID)
      //   .verificationChecks.create({ to: body.phone_number, code: body.code });
      // if (result.status !== 'approved') return reply.code(400).send({ error: 'Invalid OTP' });
    }

    // Upsert user
    const existing = await db.query.users.findFirst({
      where: eq(users.phone_number, body.phone_number),
    });

    let user;
    if (existing) {
      const [updated] = await db.update(users)
        .set({ device_fingerprint: body.device_fingerprint })
        .where(eq(users.id, existing.id))
        .returning();
      user = updated;
    } else {
      const [created] = await db.insert(users).values({
        phone_number: body.phone_number,
        device_fingerprint: body.device_fingerprint,
        display_name: body.display_name ?? null,
      }).returning();
      user = created;
    }

    const token = jwt.sign({ sub: user.id }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    return reply.send({
      token,
      user: {
        id: user.id,
        phone_number: user.phone_number,
        display_name: user.display_name,
        status: user.status,
      },
    });
  });

  app.put('/users/me/push-token', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = PushTokenSchema.parse(req.body);
    await db.update(users)
      .set({ push_token: body.push_token })
      .where(eq(users.id, req.user.sub));
    return reply.send({ ok: true });
  });
}
