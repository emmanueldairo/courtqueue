import { sql } from 'drizzle-orm';
import {
  pgTable, uuid, varchar, decimal, integer, boolean,
  timestamp, pgEnum, jsonb, index, uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userStatusEnum = pgEnum('user_status', ['active', 'banned', 'cooldown']);
export const queueStatusEnum = pgEnum('queue_status', ['waiting', 'notified', 'checked_in', 'expired', 'completed']);
export const violationTypeEnum = pgEnum('violation_type', ['no_show', 'rate_limit', 'duplicate_device', 'invalid_qr']);

export const users = pgTable('users', {
  id:                 uuid('id').primaryKey().defaultRandom(),
  phone_number:       varchar('phone_number', { length: 20 }).notNull().unique(),
  device_fingerprint: varchar('device_fingerprint', { length: 128 }).notNull(),
  display_name:       varchar('display_name', { length: 50 }),
  status:             userStatusEnum('status').notNull().default('active'),
  cooldown_until:     timestamp('cooldown_until', { withTimezone: true }),
  no_show_count:      integer('no_show_count').notNull().default(0),
  push_token:         varchar('push_token', { length: 256 }),
  created_at:         timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('users_device_fingerprint_idx').on(t.device_fingerprint),
  index('users_status_idx').on(t.status),
]);

export const courts = pgTable('courts', {
  id:              uuid('id').primaryKey().defaultRandom(),
  name:            varchar('name', { length: 100 }).notNull(),
  location_lat:    decimal('location_lat', { precision: 10, scale: 7 }).notNull(),
  location_lng:    decimal('location_lng', { precision: 10, scale: 7 }).notNull(),
  qr_token:        varchar('qr_token', { length: 128 }).notNull(),
  qr_expires_at:   timestamp('qr_expires_at', { withTimezone: true }).notNull(),
  max_queue_size:  integer('max_queue_size').notNull().default(8),
  is_active:       boolean('is_active').notNull().default(true),
}, (t) => [
  index('courts_qr_token_idx').on(t.qr_token),
  index('courts_is_active_idx').on(t.is_active),
]);

export const queue_entries = pgTable('queue_entries', {
  id:               uuid('id').primaryKey().defaultRandom(),
  court_id:         uuid('court_id').notNull().references(() => courts.id),
  user_id:          uuid('user_id').notNull().references(() => users.id),
  position:         integer('position').notNull(),
  party_size:       integer('party_size').notNull().default(1),
  status:           queueStatusEnum('status').notNull().default('waiting'),
  joined_at:        timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  notified_at:      timestamp('notified_at', { withTimezone: true }),
  checkin_deadline: timestamp('checkin_deadline', { withTimezone: true }),
  session_token:    varchar('session_token', { length: 128 }),
}, (t) => [
  index('queue_entries_court_status_idx').on(t.court_id, t.status),
  index('queue_entries_checkin_deadline_idx').on(t.checkin_deadline),
  // Prevents a user from having more than one active slot per court
  uniqueIndex('queue_entries_active_user_idx')
    .on(t.user_id, t.court_id)
    .where(sql`status IN ('waiting', 'notified')`),
]);

export const violations = pgTable('violations', {
  id:         uuid('id').primaryKey().defaultRandom(),
  user_id:    uuid('user_id').notNull().references(() => users.id),
  court_id:   uuid('court_id').notNull().references(() => courts.id),
  type:       violationTypeEnum('type').notNull(),
  metadata:   jsonb('metadata').notNull().default({}),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('violations_user_created_idx').on(t.user_id, t.created_at),
  index('violations_type_idx').on(t.type),
]);

export const sessions = pgTable('sessions', {
  id:             uuid('id').primaryKey().defaultRandom(),
  court_id:       uuid('court_id').notNull().references(() => courts.id),
  user_id:        uuid('user_id').notNull().references(() => users.id),
  started_at:     timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  ended_at:       timestamp('ended_at', { withTimezone: true }),
  queue_entry_id: uuid('queue_entry_id').notNull().references(() => queue_entries.id),
}, (t) => [
  index('sessions_court_started_idx').on(t.court_id, t.started_at),
  index('sessions_user_idx').on(t.user_id),
]);
