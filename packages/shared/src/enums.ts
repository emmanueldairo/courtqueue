export const USER_STATUS = {
  ACTIVE: 'active',
  BANNED: 'banned',
  COOLDOWN: 'cooldown',
} as const;
export type UserStatus = (typeof USER_STATUS)[keyof typeof USER_STATUS];

export const QUEUE_STATUS = {
  WAITING: 'waiting',
  NOTIFIED: 'notified',
  CHECKED_IN: 'checked_in',
  EXPIRED: 'expired',
  COMPLETED: 'completed',
} as const;
export type QueueStatus = (typeof QUEUE_STATUS)[keyof typeof QUEUE_STATUS];

export const VIOLATION_TYPE = {
  NO_SHOW: 'no_show',
  RATE_LIMIT: 'rate_limit',
  DUPLICATE_DEVICE: 'duplicate_device',
  INVALID_QR: 'invalid_qr',
} as const;
export type ViolationType = (typeof VIOLATION_TYPE)[keyof typeof VIOLATION_TYPE];
