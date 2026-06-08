import type { FastifyRequest, FastifyReply } from 'fastify';
import { getRedis } from '../redis/client';
import { RATE_LIMIT_OTP_MAX, RATE_LIMIT_OTP_WINDOW_SECONDS } from '@courtqueue/shared';

export async function rateLimitByPhone(req: FastifyRequest, reply: FastifyReply) {
  const body = req.body as { phone_number?: string };
  const phone = body?.phone_number;
  if (!phone) return;

  const redis = getRedis();
  const key = `rate:phone:${phone}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, RATE_LIMIT_OTP_WINDOW_SECONDS);
  }
  if (count > RATE_LIMIT_OTP_MAX) {
    return reply.code(429).send({ error: 'Too many OTP requests. Try again in 60 seconds.', code: 'RATE_LIMITED' });
  }
}
