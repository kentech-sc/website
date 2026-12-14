CREATE TABLE "app"."events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"prize_limit" integer NOT NULL,
	"winner_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_slug_unique" UNIQUE("slug"),
	CONSTRAINT "events_winner_count_check" CHECK ("app"."events"."winner_count" >= 0),
	CONSTRAINT "events_prize_limit_check" CHECK ("app"."events"."prize_limit" > 0),
	CONSTRAINT "events_winner_count_limit_check" CHECK ("app"."events"."winner_count" <= "app"."events"."prize_limit")
);
--> statement-breakpoint
ALTER TABLE "app"."events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."event_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"offering_id" uuid NOT NULL,
	"review_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_at" timestamp with time zone,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"void_reason" text,
	CONSTRAINT "event_tickets_user_offering_unique" UNIQUE("event_id","user_id","offering_id")
);
--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."event_plays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"ticket_id" uuid NOT NULL,
	"seed" text NOT NULL,
	"outcome" text NOT NULL,
	"engine_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"claimed_at" timestamp with time zone,
	"claimed_by" uuid,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancel_reason" text,
	CONSTRAINT "event_plays_ticket_id_unique" UNIQUE("ticket_id"),
	CONSTRAINT "event_plays_outcome_check" CHECK ("app"."event_plays"."outcome" in ('win', 'lose'))
);
--> statement-breakpoint
ALTER TABLE "app"."event_plays" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."event_blocks" (
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"blocked_by" uuid,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_blocks_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "academic"."reviews"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_ticket_id_event_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "app"."event_tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_claimed_by_users_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_blocked_by_users_id_fk" FOREIGN KEY ("blocked_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_tickets_event_user_created_idx" ON "app"."event_tickets" USING btree ("event_id","user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "event_plays_active_win_unique" ON "app"."event_plays" USING btree ("event_id","user_id") WHERE "app"."event_plays"."outcome" = 'win' and "app"."event_plays"."cancelled_at" is null;--> statement-breakpoint
CREATE INDEX "event_plays_event_outcome_idx" ON "app"."event_plays" USING btree ("event_id","outcome");--> statement-breakpoint
INSERT INTO "app"."events" ("slug", "starts_at", "ends_at", "prize_limit")
VALUES ('2026-fall-review', '2026-12-01T00:00:00+09:00', '2026-12-08T18:00:00+09:00', 20);
