import type { UserStatus, QueueStatus, ViolationType } from './enums';

export interface User {
  id: string;
  phone_number: string;
  device_fingerprint: string;
  display_name: string | null;
  status: UserStatus;
  cooldown_until: Date | null;
  no_show_count: number;
  created_at: Date;
}

export interface Court {
  id: string;
  name: string;
  location_lat: string;
  location_lng: string;
  qr_token: string;
  qr_expires_at: Date;
  max_queue_size: number;
  is_active: boolean;
}

export interface QueueEntry {
  id: string;
  court_id: string;
  user_id: string;
  position: number;
  party_size: number;
  status: QueueStatus;
  joined_at: Date;
  notified_at: Date | null;
  checkin_deadline: Date | null;
  session_token: string | null;
}

export interface Violation {
  id: string;
  user_id: string;
  court_id: string;
  type: ViolationType;
  metadata: Record<string, unknown>;
  created_at: Date;
}

export interface Session {
  id: string;
  court_id: string;
  user_id: string;
  started_at: Date;
  ended_at: Date | null;
  queue_entry_id: string;
}
