import { z } from 'zod';

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const SendOtpSchema = z.object({
  phone_number: z.string().min(7).max(20),
});

export const VerifyOtpSchema = z.object({
  phone_number: z.string().min(7).max(20),
  code: z.string().length(6),
  device_fingerprint: z.string().min(8),
  display_name: z.string().max(50).optional(),
});

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string().uuid(),
    phone_number: z.string(),
    display_name: z.string().nullable(),
    status: z.string(),
  }),
});

// ─── Courts ───────────────────────────────────────────────────────────────────

export const CreateCourtSchema = z.object({
  name: z.string().min(1).max(100),
  location_lat: z.number().min(-90).max(90),
  location_lng: z.number().min(-180).max(180),
  max_queue_size: z.number().int().min(1).max(50).default(8),
});

export const CourtScanSchema = z.object({
  qr_token: z.string().min(1),
});

export const CourtScanResponseSchema = z.object({
  session_token: z.string(),
  court_id: z.string().uuid(),
  court_name: z.string(),
});

// ─── Queue ────────────────────────────────────────────────────────────────────

export const JoinQueueSchema = z.object({
  court_id: z.string().uuid(),
  party_size: z.number().int().min(1).max(4),
  session_token: z.string(),
});

export const QueuePositionResponseSchema = z.object({
  position: z.number().int(),
  queue_length: z.number().int(),
  estimated_wait_minutes: z.number(),
  status: z.string(),
  checkin_deadline: z.string().nullable(),
});

// ─── Check-in ─────────────────────────────────────────────────────────────────

export const CheckInSchema = z.object({
  session_token: z.string(),
  court_id: z.string().uuid(),
});

// ─── Push token ───────────────────────────────────────────────────────────────

export const PushTokenSchema = z.object({
  push_token: z.string().min(1),
});

// ─── Error ────────────────────────────────────────────────────────────────────

export const ErrorResponseSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
});

// Inferred types
export type SendOtpInput = z.infer<typeof SendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type CreateCourtInput = z.infer<typeof CreateCourtSchema>;
export type CourtScanInput = z.infer<typeof CourtScanSchema>;
export type JoinQueueInput = z.infer<typeof JoinQueueSchema>;
export type CheckInInput = z.infer<typeof CheckInSchema>;
export type PushTokenInput = z.infer<typeof PushTokenSchema>;
