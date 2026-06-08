import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/client';
import { courts } from '../db/schema';
import { getRedis } from '../redis/client';
import { QR_TTL_SECONDS, SESSION_TOKEN_TTL_SECONDS } from '@courtqueue/shared';

export async function createCourt(data: {
  name: string;
  location_lat: number;
  location_lng: number;
  max_queue_size: number;
}) {
  const qr_token = crypto.randomBytes(32).toString('hex');
  const qr_expires_at = new Date(Date.now() + QR_TTL_SECONDS * 1000);
  const [court] = await db.insert(courts).values({
    ...data,
    location_lat: String(data.location_lat),
    location_lng: String(data.location_lng),
    qr_token,
    qr_expires_at,
  }).returning();
  return court;
}

export async function getActiveCourts() {
  return db.query.courts.findMany({ where: eq(courts.is_active, true) });
}

export async function getCourtById(id: string) {
  return db.query.courts.findFirst({ where: eq(courts.id, id) });
}

export async function rotateCourtsQrTokens() {
  const activeCourts = await getActiveCourts();
  for (const court of activeCourts) {
    const qr_token = crypto.randomBytes(32).toString('hex');
    const qr_expires_at = new Date(Date.now() + QR_TTL_SECONDS * 1000);
    await db.update(courts)
      .set({ qr_token, qr_expires_at })
      .where(eq(courts.id, court.id));
  }
}

export async function validateQrAndIssueSessionToken(
  courtId: string,
  qrToken: string,
  userId: string
): Promise<string | null> {
  const court = await db.query.courts.findFirst({ where: eq(courts.id, courtId) });
  if (!court || !court.is_active) return null;
  if (court.qr_token !== qrToken) return null;
  if (court.qr_expires_at < new Date()) return null;

  const sessionToken = crypto.randomUUID();
  const redis = getRedis();
  await redis.set(`session_token:${sessionToken}`, userId, 'EX', SESSION_TOKEN_TTL_SECONDS);
  return sessionToken;
}

export async function isCourtOccupied(courtId: string): Promise<boolean> {
  const redis = getRedis();
  return (await redis.exists(`court:occupied:${courtId}`)) === 1;
}
