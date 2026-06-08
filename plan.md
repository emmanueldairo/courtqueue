# CourtQueue — Build Plan

## What We're Building
A tennis court queue management system. Players scan a QR code at a court, join a virtual queue, and get a push notification when it's their turn. No-shows are tracked and penalized with a cooldown. The system uses rotating QR tokens, phone OTP auth, and device fingerprinting to prevent abuse.

---

## Monorepo Structure

```
TCA/
├── apps/
│   ├── api/          # Fastify backend (Node.js 20 + TypeScript)
│   └── mobile/       # React Native Expo app
├── packages/
│   └── shared/       # Zod schemas, TypeScript types, enums, constants
├── docker-compose.yml
├── turbo.json
├── package.json      # pnpm workspaces root
└── .env.example
```

**Tooling**: pnpm workspaces + Turborepo

---

## Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Backend | Fastify + TypeScript 5 | Fast, typed route handlers, built-in schema validation |
| ORM | Drizzle ORM + drizzle-kit | Fully type-safe SQL, schema = migrations |
| Database | PostgreSQL 16 | Relational, partial unique indexes, JSONB for violation metadata |
| Cache / queue state | Redis 7 | Sorted Sets for queue order, atomic Lua scripts, TTL keys |
| Job queue | BullMQ | Built on Redis, delayed jobs for check-in expiry, repeatable for QR rotation |
| Auth | JWT + one-time session tokens in Redis | Stateless auth + replay-safe check-in |
| OTP (prod) | Twilio Verify | SMS phone verification |
| Push (prod) | Firebase Admin SDK | FCM push notifications |
| Device ID | `expo-application` + `expo-device` | Replaces FingerprintJS Pro (no account needed) |
| Mobile | Expo (bare), React Query, Zustand | QR scanning, push notifications, live queue state |
| Validation | Zod (in `packages/shared`) | Single schema shared by both api and mobile |
| Testing | Vitest + Testcontainers | Integration tests against real Postgres + Redis |

---

## Dev Environment Notes
External services are mocked during development — no accounts needed to start:
- **OTP**: Set `DEV_OTP_BYPASS=true` in `.env` → any phone number + OTP `000000` passes
- **Push notifications**: Console.log in dev; wire real Firebase credentials later
- **Device fingerprint**: Computed from Expo APIs, no FingerprintJS Pro account needed

Run locally with:
```bash
docker compose up postgres redis -d
pnpm --filter api db:migrate
pnpm --filter api dev        # API on :3000
pnpm --filter mobile start   # Expo on device/simulator
```

---

## Data Model (5 Tables)

### `users`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| phone_number | VARCHAR UNIQUE | Verified via OTP |
| device_fingerprint | VARCHAR | Expo device hash |
| display_name | VARCHAR | Optional |
| status | ENUM | active \| banned \| cooldown |
| cooldown_until | TIMESTAMPTZ | Null if not in cooldown |
| no_show_count | INT | Cached count |
| created_at | TIMESTAMPTZ | |

### `courts`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR | e.g. "Court 3 – Elmdale Park" |
| location_lat/lng | DECIMAL | GPS |
| qr_token | VARCHAR | Current rotating token |
| qr_expires_at | TIMESTAMPTZ | Rotates every 5 min |
| max_queue_size | INT | e.g. 8 groups |
| is_active | BOOLEAN | Admin can disable |

### `queue_entries`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| court_id | UUID FK | |
| user_id | UUID FK | |
| position | INT | 1 = next up |
| party_size | INT | 1–4 |
| status | ENUM | waiting \| notified \| checked_in \| expired \| completed |
| joined_at | TIMESTAMPTZ | |
| notified_at | TIMESTAMPTZ | When push sent |
| checkin_deadline | TIMESTAMPTZ | notified_at + 5 min |
| session_token | VARCHAR | One-time QR scan token |

**Critical index**: `UNIQUE(user_id, court_id) WHERE status IN ('waiting', 'notified')` — prevents double-joining at the database level.

### `violations`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| user_id | UUID FK | |
| court_id | UUID FK | |
| type | ENUM | no_show \| rate_limit \| duplicate_device \| invalid_qr |
| metadata | JSONB | IP, device, context |
| created_at | TIMESTAMPTZ | |

### `sessions`
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| court_id | UUID FK | |
| user_id | UUID FK | |
| started_at | TIMESTAMPTZ | |
| ended_at | TIMESTAMPTZ | Null if still playing |
| queue_entry_id | UUID FK | |

---

## Redis Key Schema

```
queue:{court_id}            Sorted Set  — score = joined_at timestamp
                            Members = user UUIDs; position = ZRANK

lock:queue:{court_id}       String      — distributed lock during join, EX 5s

session_token:{token}       String      — maps to user UUID, EX 300s (one-time use)

cooldown:{user_id}          String      — value "1", EX 1800s

court:occupied:{court_id}   String      — value "1", EX max_session_seconds

rate:phone:{phone}          String      — INCR counter, EX 60s
```

---

## Build Phases

### Phase 0 — Monorepo Scaffold
- Init pnpm workspaces + Turborepo
- `packages/shared`: enums, constants, Zod schemas, TypeScript interfaces
- `apps/api`: Fastify app + `GET /health`
- `apps/mobile`: `npx create-expo-app` bare workflow
- `docker-compose.yml`: postgres:16 + redis:7 with healthchecks
- `.env.example`

### Phase 1 — Database Schema & Migrations
- Drizzle ORM schema for all 5 tables (`apps/api/src/db/schema.ts`)
- Partial unique index on `queue_entries`
- `drizzle-kit generate` → commit SQL migration
- Zod-validated env config (throws on startup if missing vars)
- ioredis client singleton

### Phase 2 — Auth & User Service
- `POST /auth/send-otp` — rate limited; dev bypass with `000000`
- `POST /auth/verify-otp` → upsert user, store device fingerprint, return JWT
- `PUT /users/me/push-token`
- JWT middleware (Fastify preHandler)
- Device dedup middleware (blocks same fingerprint on multiple accounts)
- `user.service.checkUserEligibility(userId)` — checks status, cooldown, active queue slots

### Phase 3 — Court Service & QR Rotation
- `POST /admin/courts`, `GET /courts`
- BullMQ repeatable job (every 5 min): rotate `qr_token` per court
- `POST /courts/:courtId/scan`:
  - Validate token matches court + not expired
  - On success: generate one-time `session_token` in Redis (EX 300)
  - On failure: log `invalid_qr` violation, return 401
- `GET /courts/:courtId/queue` — queue length + user's position

### Phase 4 — Queue Service Core *(most critical)*
- `POST /queue/join`:
  1. Check user eligibility
  2. Acquire per-court Redis lock (`SET lock:queue:{courtId} NX EX 5`)
  3. Execute atomic Lua script: check not already in queue + queue not full → ZADD
  4. Open PG transaction: INSERT into `queue_entries`
  5. If PG fails: ZREM as compensation, release lock
  6. Release lock
- `DELETE /queue/leave`
- `GET /queue/:courtId/position` — `{ position, queueLength, estimatedWaitMinutes }`
- `GET /queue/:courtId/stream` — SSE live updates every 10s

### Phase 5 — BullMQ Jobs
**`notifyNextUser` worker** (triggered by check-in, session end, no-show):
- `ZRANGE queue:{courtId} 0 0` → get first user
- Send push notification (Firebase / console.log in dev)
- UPDATE queue_entry to `notified`, set `checkin_deadline = now + 5min`
- Enqueue delayed `checkin-expiry` job (300s delay)

**`checkinExpiry` worker** (idempotent):
1. If `queue_entry.status != 'notified'` → exit early (already checked in)
2. UPDATE status to `expired`; ZREM from Redis queue
3. INSERT `violations` row (`type: no_show`)
4. Count violations in last 24h from `violations` table (not `users.no_show_count`)
5. If count ≥ 2: `SET cooldown:{userId} 1 EX 1800`, UPDATE user status to `cooldown`
6. Dispatch `notifyNextUser` for the court

**`qrRotation` worker** (repeatable, every 5 min — from Phase 3)

### Phase 6 — Check-In & Session Management
- `POST /queue/checkin`:
  - Validate `session_token` in Redis (Lua GET+DEL atomically — prevents replay attacks)
  - Check `status = 'notified'` and `checkin_deadline > NOW()`
  - UPDATE queue_entry to `checked_in`; INSERT into `sessions`; SET `court:occupied:{courtId}`
- `POST /session/:sessionId/end`:
  - UPDATE `sessions.ended_at`; UPDATE queue_entry to `completed`
  - DEL `court:occupied:{courtId}`; dispatch `notifyNextUser`

### Phase 7 — Mobile App (Expo)
**Auth flow**:
- `PhoneEntry.tsx` — phone number input with country picker
- `OtpVerify.tsx` — 6-digit OTP, auto-submit on completion

**Court flow**:
- `CourtList.tsx` — list of active courts
- `CourtDetail.tsx` — court info + "Scan to Join" button

**Queue flow**:
- `QrScanner.tsx` — `expo-camera` barcode scan → `POST /courts/:id/scan`
- `QueuePosition.tsx` — live position (SSE or 10s poll), handles `notified` state with countdown CTA
- `CheckIn.tsx` — 5-min countdown + "I'm Here" button
- `ActiveSession.tsx` — "Done Playing" + elapsed time

**State**: Zustand for `authToken`, `currentUser`, `activeQueueEntry`. React Query for all API calls. Shared Zod schemas validate all API responses on the client.

**Push**: `expo-notifications` registers on launch → `PUT /users/me/push-token`.

**Device fingerprint**: `SHA-256(applicationId + osInternalBuildId + modelId)` sent as `X-Device-Fingerprint` header.

### Phase 8 — Tests
Integration tests (Vitest + Testcontainers — real Postgres + Redis):
- **Race condition**: 10 concurrent joins on 8-slot court → assert exactly 8 succeed
- **Duplicate slot**: 2 concurrent joins from same user → assert exactly 1 succeeds
- **No-show threshold**: Insert 2 violations, run `checkinExpiry` worker, assert `users.status = 'cooldown'`
- **Rate limiting**: 6+ OTP requests from same phone → assert 429 on 6th

API tests via Fastify `inject()` (no network, fast).

---

## End-to-End Verification Checklist

Once all phases are built:

- [ ] `docker compose up postgres redis -d`
- [ ] `pnpm --filter api db:migrate` → tables exist
- [ ] `pnpm --filter api dev` → `GET /health` returns 200
- [ ] Auth: send OTP to any number, verify with `000000`, receive JWT
- [ ] Create a court: `POST /admin/courts`
- [ ] Scan QR: `POST /courts/:id/scan` with court's `qr_token` → receive `session_token`
- [ ] Join queue: `POST /queue/join` → position 1
- [ ] Trigger notification manually via dev route
- [ ] Check in: `POST /queue/checkin` with `session_token` → `sessions` row created
- [ ] End session: `POST /session/:id/end` → court freed, next user notified
- [ ] No-show path: Let `checkin_deadline` pass → user dropped, violation logged
- [ ] Mobile app: full flow on physical device via Expo Go

---

## Critical Files (in build order)

1. `packages/shared/src/schemas/index.ts` — Zod schemas and types; everything depends on these
2. `apps/api/src/db/schema.ts` — Drizzle table definitions + partial unique index
3. `apps/api/src/services/queue.service.ts` — Lua script + lock for atomic join
4. `apps/api/src/queues/workers/checkinExpiry.worker.ts` — no-show + cooldown + queue advancement
5. `docker-compose.yml` — must be running before `pnpm dev`
