CREATE TYPE "public"."queue_status" AS ENUM('waiting', 'notified', 'checked_in', 'expired', 'completed');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'banned', 'cooldown');--> statement-breakpoint
CREATE TYPE "public"."violation_type" AS ENUM('no_show', 'rate_limit', 'duplicate_device', 'invalid_qr');--> statement-breakpoint
CREATE TABLE "courts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"location_lat" numeric(10, 7) NOT NULL,
	"location_lng" numeric(10, 7) NOT NULL,
	"qr_token" varchar(128) NOT NULL,
	"qr_expires_at" timestamp with time zone NOT NULL,
	"max_queue_size" integer DEFAULT 8 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "queue_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"court_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"party_size" integer DEFAULT 1 NOT NULL,
	"status" "queue_status" DEFAULT 'waiting' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone,
	"checkin_deadline" timestamp with time zone,
	"session_token" varchar(128)
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"court_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"queue_entry_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"device_fingerprint" varchar(128) NOT NULL,
	"display_name" varchar(50),
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"cooldown_until" timestamp with time zone,
	"no_show_count" integer DEFAULT 0 NOT NULL,
	"push_token" varchar(256),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_phone_number_unique" UNIQUE("phone_number")
);
--> statement-breakpoint
CREATE TABLE "violations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"court_id" uuid NOT NULL,
	"type" "violation_type" NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_queue_entry_id_queue_entries_id_fk" FOREIGN KEY ("queue_entry_id") REFERENCES "public"."queue_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violations" ADD CONSTRAINT "violations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violations" ADD CONSTRAINT "violations_court_id_courts_id_fk" FOREIGN KEY ("court_id") REFERENCES "public"."courts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "courts_qr_token_idx" ON "courts" USING btree ("qr_token");--> statement-breakpoint
CREATE INDEX "courts_is_active_idx" ON "courts" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "queue_entries_court_status_idx" ON "queue_entries" USING btree ("court_id","status");--> statement-breakpoint
CREATE INDEX "queue_entries_checkin_deadline_idx" ON "queue_entries" USING btree ("checkin_deadline");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_entries_active_user_idx" ON "queue_entries" USING btree ("user_id","court_id") WHERE status IN ('waiting', 'notified');--> statement-breakpoint
CREATE INDEX "sessions_court_started_idx" ON "sessions" USING btree ("court_id","started_at");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "users_device_fingerprint_idx" ON "users" USING btree ("device_fingerprint");--> statement-breakpoint
CREATE INDEX "users_status_idx" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX "violations_user_created_idx" ON "violations" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "violations_type_idx" ON "violations" USING btree ("type");