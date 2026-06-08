import { eq, and, inArray } from 'drizzle-orm';
import { db } from '../db/client';
import { users, queue_entries } from '../db/schema';
import { QUEUE_STATUS, USER_STATUS } from '@courtqueue/shared';

export interface EligibilityResult {
  eligible: boolean;
  reason?: string;
  code?: string;
}

export async function checkUserEligibility(userId: string): Promise<EligibilityResult> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) return { eligible: false, reason: 'User not found', code: 'USER_NOT_FOUND' };

  if (user.status === USER_STATUS.BANNED) {
    return { eligible: false, reason: 'Account is banned', code: 'BANNED' };
  }

  if (user.status === USER_STATUS.COOLDOWN && user.cooldown_until && user.cooldown_until > new Date()) {
    return {
      eligible: false,
      reason: `Account in cooldown until ${user.cooldown_until.toISOString()}`,
      code: 'COOLDOWN',
    };
  }

  // Clear expired cooldown
  if (user.status === USER_STATUS.COOLDOWN && (!user.cooldown_until || user.cooldown_until <= new Date())) {
    await db.update(users).set({ status: 'active', cooldown_until: null }).where(eq(users.id, userId));
  }

  // Check for existing active queue slot (any court)
  const activeSlot = await db.query.queue_entries.findFirst({
    where: and(
      eq(queue_entries.user_id, userId),
      inArray(queue_entries.status, [QUEUE_STATUS.WAITING, QUEUE_STATUS.NOTIFIED])
    ),
  });

  if (activeSlot) {
    return { eligible: false, reason: 'Already in a queue', code: 'ALREADY_IN_QUEUE' };
  }

  return { eligible: true };
}
