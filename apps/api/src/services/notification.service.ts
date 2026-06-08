import { env } from '../config/env';

interface PushPayload {
  userId: string;
  pushToken: string | null;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function sendPushNotification(payload: PushPayload): Promise<void> {
  if (env.NODE_ENV !== 'production' || !payload.pushToken) {
    console.log(`[push:dev] → ${payload.title}: ${payload.body} (user: ${payload.userId})`);
    return;
  }

  // Production: send via Firebase Admin SDK
  // Requires FIREBASE_* env vars to be set and firebase-admin initialized
  try {
    // Dynamic import so the app boots in dev without firebase-admin installed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = await import('firebase-admin' as any);
    await admin.default.messaging().send({
      token: payload.pushToken,
      notification: { title: payload.title, body: payload.body },
      data: payload.data ?? {},
    });
  } catch (err) {
    console.error('[push] failed to send notification:', err);
  }
}
