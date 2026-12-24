CREATE SCHEMA "academic";
--> statement-breakpoint
CREATE SCHEMA "app";
--> statement-breakpoint
CREATE SCHEMA "community";
--> statement-breakpoint
CREATE SCHEMA "private";
--> statement-breakpoint
CREATE SCHEMA "points";
--> statement-breakpoint
CREATE TABLE "academic"."course_meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offering_id" uuid NOT NULL,
	"weekday" integer NOT NULL,
	"starts_at" integer NOT NULL,
	"ends_at" integer NOT NULL,
	"room" text,
	CONSTRAINT "course_meetings_weekday_check" CHECK ("academic"."course_meetings"."weekday" between 1 and 7),
	CONSTRAINT "course_meetings_time_check" CHECK ("academic"."course_meetings"."starts_at" >= 0 and "academic"."course_meetings"."ends_at" <= 1440 and "academic"."course_meetings"."starts_at" < "academic"."course_meetings"."ends_at")
);
--> statement-breakpoint
ALTER TABLE "academic"."course_meetings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."course_offering_professors" (
	"offering_id" uuid NOT NULL,
	"professor_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "course_offering_professors_offering_id_professor_id_pk" PRIMARY KEY("offering_id","professor_id"),
	CONSTRAINT "course_offering_professors_position_unique" UNIQUE("offering_id","position"),
	CONSTRAINT "course_offering_professors_position_check" CHECK ("academic"."course_offering_professors"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "academic"."course_offering_professors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."course_offerings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" text NOT NULL,
	"year" integer NOT NULL,
	"term" integer NOT NULL,
	"academic_career" text DEFAULT 'undergraduate' NOT NULL,
	"section" text DEFAULT '01' NOT NULL,
	"subtitle" text,
	"capacity" integer,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_offerings_term_career_course_section_unique" UNIQUE("year","term","academic_career","course_id","section"),
	CONSTRAINT "course_offerings_term_check" CHECK ("academic"."course_offerings"."term" between 1 and 4),
	CONSTRAINT "course_offerings_academic_career_check" CHECK ("academic"."course_offerings"."academic_career" in ('undergraduate', 'graduate')),
	CONSTRAINT "course_offerings_capacity_check" CHECK ("academic"."course_offerings"."capacity" is null or "academic"."course_offerings"."capacity" >= 0)
);
--> statement-breakpoint
ALTER TABLE "academic"."course_offerings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."course_completions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"course_id" text,
	"offering_id" uuid,
	"year" integer NOT NULL,
	"term" integer NOT NULL,
	"credits" numeric(4, 1) NOT NULL,
	"grade" text,
	"status" text DEFAULT 'passed' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_completions_user_course_term_unique" UNIQUE("user_id","course_id","year","term"),
	CONSTRAINT "course_completions_user_offering_unique" UNIQUE("user_id","offering_id"),
	CONSTRAINT "course_completions_reference_check" CHECK (num_nonnulls("academic"."course_completions"."course_id", "academic"."course_completions"."offering_id") = 1),
	CONSTRAINT "course_completions_term_check" CHECK ("academic"."course_completions"."term" between 1 and 4),
	CONSTRAINT "course_completions_credits_check" CHECK ("academic"."course_completions"."credits" >= 0),
	CONSTRAINT "course_completions_status_check" CHECK ("academic"."course_completions"."status" in ('passed', 'failed', 'withdrawn')),
	CONSTRAINT "course_completions_source_check" CHECK ("academic"."course_completions"."source" in ('manual', 'portal', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "academic"."course_completions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."courses" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"subcategory" text,
	"level" integer,
	"credits" numeric(4, 1) NOT NULL,
	"credit_type" text DEFAULT 'numeric' NOT NULL,
	"grad_excluded" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "courses_credits_check" CHECK ("academic"."courses"."credits" >= 0),
	CONSTRAINT "courses_credit_type_check" CHECK ("academic"."courses"."credit_type" in ('numeric', 'pass'))
);
--> statement-breakpoint
ALTER TABLE "academic"."courses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."graduation_policies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"admission_year_from" integer NOT NULL,
	"admission_year_to" integer NOT NULL,
	"rules" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "graduation_policies_year_range_unique" UNIQUE("admission_year_from","admission_year_to"),
	CONSTRAINT "graduation_policies_year_range_check" CHECK ("academic"."graduation_policies"."admission_year_from" <= "academic"."graduation_policies"."admission_year_to")
);
--> statement-breakpoint
ALTER TABLE "academic"."graduation_policies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."professors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "professors_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "academic"."professors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offering_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"assignment_score" double precision NOT NULL,
	"lecture_score" double precision NOT NULL,
	"exam_score" double precision NOT NULL,
	"satisfaction_score" double precision NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_scores_check" CHECK ("academic"."reviews"."assignment_score" between 1 and 5
				and "academic"."reviews"."lecture_score" between 1 and 5
				and "academic"."reviews"."exam_score" between 1 and 5
				and "academic"."reviews"."satisfaction_score" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "academic"."reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."student_academic_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"admission_year" integer NOT NULL,
	"esp_waived_course_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hide_grades" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_academic_profiles_admission_year_check" CHECK ("academic"."student_academic_profiles"."admission_year" between 2022 and 2100),
	CONSTRAINT "student_academic_profiles_esp_waived_courses_check" CHECK (jsonb_typeof("academic"."student_academic_profiles"."esp_waived_course_ids") = 'array')
);
--> statement-breakpoint
ALTER TABLE "academic"."student_academic_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."timetable_items" (
	"timetable_id" uuid NOT NULL,
	"offering_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"change_reason" text,
	CONSTRAINT "timetable_items_timetable_id_offering_id_pk" PRIMARY KEY("timetable_id","offering_id"),
	CONSTRAINT "timetable_items_change_reason_check" CHECK ("academic"."timetable_items"."change_reason" is null or "academic"."timetable_items"."change_reason" in ('schedule_changed', 'cancelled', 'details_changed'))
);
--> statement-breakpoint
ALTER TABLE "academic"."timetable_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "academic"."timetables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"term" integer NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"is_confirmed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timetables_user_term_position_unique" UNIQUE("user_id","year","term","position"),
	CONSTRAINT "timetables_user_term_name_unique" UNIQUE("user_id","year","term","name"),
	CONSTRAINT "timetables_term_check" CHECK ("academic"."timetables"."term" between 1 and 4),
	CONSTRAINT "timetables_position_check" CHECK ("academic"."timetables"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "academic"."timetables" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."activity_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid NOT NULL,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"cause" text NOT NULL,
	"before_snapshot" jsonb,
	"after_snapshot" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."activity_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."banners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_id" uuid NOT NULL,
	"link_url" text,
	"is_active" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."banners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."file_metas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"size" bigint NOT NULL,
	"mime" text NOT NULL,
	"ext" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "file_metas_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "app"."file_metas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."meetup_responses" (
	"meetup_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"slots" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meetup_responses_meetup_id_user_id_pk" PRIMARY KEY("meetup_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "app"."meetup_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."meetups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_id" uuid NOT NULL,
	"title" text NOT NULL,
	"mode" text NOT NULL,
	"days" text[] NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meetups_mode_check" CHECK ("app"."meetups"."mode" in ('dates', 'weekdays')),
	CONSTRAINT "meetups_days_check" CHECK (cardinality("app"."meetups"."days") between 1 and 14),
	CONSTRAINT "meetups_time_check" CHECK ("app"."meetups"."start_minute" >= 0 and "app"."meetups"."end_minute" <= 1440 and "app"."meetups"."start_minute" < "app"."meetups"."end_minute" and "app"."meetups"."start_minute" % 30 = 0 and "app"."meetups"."end_minute" % 30 = 0)
);
--> statement-breakpoint
ALTER TABLE "app"."meetups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"expiration_time" bigint,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text DEFAULT '' NOT NULL,
	"dining_breakfast" boolean DEFAULT true NOT NULL,
	"dining_lunch" boolean DEFAULT true NOT NULL,
	"dining_dinner" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_user_endpoint_unique" UNIQUE("user_id","endpoint")
);
--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."throttles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"bucket" text NOT NULL,
	"available_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "throttles_user_bucket_unique" UNIQUE("user_id","bucket"),
	CONSTRAINT "throttles_bucket_check" CHECK ("app"."throttles"."bucket" in ('article', 'comment', 'upload'))
);
--> statement-breakpoint
ALTER TABLE "app"."throttles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"display_type" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "comments_display_type_check" CHECK ("community"."comments"."display_type" in ('realName', 'nickname', 'anonymous'))
);
--> statement-breakpoint
ALTER TABLE "community"."comments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."post_files" (
	"post_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	CONSTRAINT "post_files_post_id_file_id_pk" PRIMARY KEY("post_id","file_id")
);
--> statement-breakpoint
ALTER TABLE "community"."post_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."post_likes" (
	"post_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_likes_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "community"."post_likes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"display_type" text NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"comment_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posts_board_check" CHECK ("community"."posts"."board_id" in ('notice', 'free', 'bylaw')),
	CONSTRAINT "posts_display_type_check" CHECK ("community"."posts"."display_type" in ('realName', 'nickname', 'anonymous')),
	CONSTRAINT "posts_view_count_check" CHECK ("community"."posts"."view_count" >= 0),
	CONSTRAINT "posts_comment_count_check" CHECK ("community"."posts"."comment_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "community"."posts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."submission_files" (
	"submission_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	CONSTRAINT "submission_files_submission_id_file_id_pk" PRIMARY KEY("submission_id","file_id")
);
--> statement-breakpoint
ALTER TABLE "community"."submission_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."submission_supports" (
	"submission_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_supports_submission_id_user_id_pk" PRIMARY KEY("submission_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "community"."submission_supports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text DEFAULT 'petition' NOT NULL,
	"category" text,
	"display_type" text DEFAULT 'realName' NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"status" text DEFAULT 'ongoing' NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"author_id" uuid NOT NULL,
	"responder_id" uuid,
	"response" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_kind_check" CHECK ("community"."submissions"."kind" in ('petition', 'feedback')),
	CONSTRAINT "submissions_category_check" CHECK (("community"."submissions"."kind" = 'petition' and "community"."submissions"."category" is null) or ("community"."submissions"."kind" = 'feedback' and "community"."submissions"."category" is not null and "community"."submissions"."category" in ('executive', 'education', 'clubs', 'audit', 'election', 'website', 'other'))),
	CONSTRAINT "submissions_display_type_check" CHECK ("community"."submissions"."display_type" in ('realName', 'nickname', 'anonymous') and ("community"."submissions"."kind" <> 'petition' or "community"."submissions"."display_type" = 'realName')),
	CONSTRAINT "submissions_status_check" CHECK ("community"."submissions"."status" in ('ongoing', 'pending', 'reviewing', 'answered', 'expired')),
	CONSTRAINT "submissions_view_count_check" CHECK ("community"."submissions"."view_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "community"."submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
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
CREATE TABLE "app"."game_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"game" text NOT NULL,
	"week" date NOT NULL,
	"score" integer NOT NULL,
	"achieved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_records_user_game_week_unique" UNIQUE("user_id","game","week"),
	CONSTRAINT "game_records_game_check" CHECK ("app"."game_records"."game" in ('reaction', 'color', 'recycling', 'pitch')),
	CONSTRAINT "game_records_score_check" CHECK (("app"."game_records"."game" = 'reaction' and "app"."game_records"."score" between 0 and 2000) or ("app"."game_records"."game" in ('color', 'recycling', 'pitch') and "app"."game_records"."score" between 1 and 200))
);
--> statement-breakpoint
ALTER TABLE "app"."game_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."game_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"game" text NOT NULL,
	"seed" integer NOT NULL,
	"reaction_state" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"completed_score" integer,
	CONSTRAINT "game_sessions_user_game_unique" UNIQUE("user_id","game"),
	CONSTRAINT "game_sessions_game_check" CHECK ("app"."game_sessions"."game" in ('reaction', 'color', 'recycling', 'pitch'))
);
--> statement-breakpoint
ALTER TABLE "app"."game_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "points"."accounts" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"balance" integer DEFAULT 0 NOT NULL,
	"lifetime_earned" integer DEFAULT 0 NOT NULL,
	"lifetime_spent" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "point_accounts_lifetime_earned_check" CHECK ("points"."accounts"."lifetime_earned" >= 0),
	CONSTRAINT "point_accounts_lifetime_spent_check" CHECK ("points"."accounts"."lifetime_spent" >= 0)
);
--> statement-breakpoint
ALTER TABLE "points"."accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "points"."daily_event_counts" (
	"user_id" uuid NOT NULL,
	"date_key" date NOT NULL,
	"event_type" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_event_counts_user_id_date_key_event_type_pk" PRIMARY KEY("user_id","date_key","event_type"),
	CONSTRAINT "point_daily_event_counts_count_check" CHECK ("points"."daily_event_counts"."count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "points"."daily_event_counts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "points"."ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"amount" integer NOT NULL,
	"source_type" text,
	"source_id" text,
	"idempotency_key" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "point_ledger_entries_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "point_ledger_entries_amount_check" CHECK ("points"."ledger_entries"."amount" <> 0)
);
--> statement-breakpoint
ALTER TABLE "points"."ledger_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "private"."user_identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"issuer" text NOT NULL,
	"subject" text NOT NULL,
	"email_at_login" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_identities_issuer_subject_unique" UNIQUE("issuer","subject")
);
--> statement-breakpoint
ALTER TABLE "private"."user_identities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "private"."user_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"real_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "private"."user_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nickname" text NOT NULL,
	"gender" text,
	"house" text,
	"group" text DEFAULT 'user' NOT NULL,
	"blocked_until" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_nickname_unique" UNIQUE("nickname"),
	CONSTRAINT "users_gender_check" CHECK ("app"."users"."gender" in ('male', 'female')),
	CONSTRAINT "users_house_check" CHECK ("app"."users"."house" in ('tesla', 'edison')),
	CONSTRAINT "users_group_check" CHECK ("app"."users"."group" in ('guest', 'user', 'moderator', 'manager', 'dev'))
);
--> statement-breakpoint
ALTER TABLE "app"."users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."course_meetings" ADD CONSTRAINT "course_meetings_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_offering_professors" ADD CONSTRAINT "course_offering_professors_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_offering_professors" ADD CONSTRAINT "course_offering_professors_professor_id_professors_id_fk" FOREIGN KEY ("professor_id") REFERENCES "academic"."professors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_offerings" ADD CONSTRAINT "course_offerings_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "academic"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_completions" ADD CONSTRAINT "course_completions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_completions" ADD CONSTRAINT "course_completions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "academic"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."course_completions" ADD CONSTRAINT "course_completions_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."reviews" ADD CONSTRAINT "reviews_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."reviews" ADD CONSTRAINT "reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."student_academic_profiles" ADD CONSTRAINT "student_academic_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."timetable_items" ADD CONSTRAINT "timetable_items_timetable_id_timetables_id_fk" FOREIGN KEY ("timetable_id") REFERENCES "academic"."timetables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."timetable_items" ADD CONSTRAINT "timetable_items_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academic"."timetables" ADD CONSTRAINT "timetables_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."banners" ADD CONSTRAINT "banners_file_id_file_metas_id_fk" FOREIGN KEY ("file_id") REFERENCES "app"."file_metas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."meetup_responses" ADD CONSTRAINT "meetup_responses_meetup_id_meetups_id_fk" FOREIGN KEY ("meetup_id") REFERENCES "app"."meetups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."meetup_responses" ADD CONSTRAINT "meetup_responses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."meetups" ADD CONSTRAINT "meetups_creator_id_users_id_fk" FOREIGN KEY ("creator_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."throttles" ADD CONSTRAINT "throttles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."comments" ADD CONSTRAINT "comments_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "community"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."comments" ADD CONSTRAINT "comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."post_files" ADD CONSTRAINT "post_files_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "community"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."post_files" ADD CONSTRAINT "post_files_file_id_file_metas_id_fk" FOREIGN KEY ("file_id") REFERENCES "app"."file_metas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."post_likes" ADD CONSTRAINT "post_likes_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "community"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."post_likes" ADD CONSTRAINT "post_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."posts" ADD CONSTRAINT "posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submission_files" ADD CONSTRAINT "submission_files_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "community"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submission_files" ADD CONSTRAINT "submission_files_file_id_file_metas_id_fk" FOREIGN KEY ("file_id") REFERENCES "app"."file_metas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submission_supports" ADD CONSTRAINT "submission_supports_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "community"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submission_supports" ADD CONSTRAINT "submission_supports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submissions" ADD CONSTRAINT "submissions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community"."submissions" ADD CONSTRAINT "submissions_responder_id_users_id_fk" FOREIGN KEY ("responder_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ADD CONSTRAINT "event_blocks_blocked_by_users_id_fk" FOREIGN KEY ("blocked_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_ticket_id_event_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "app"."event_tickets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_claimed_by_users_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ADD CONSTRAINT "event_plays_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_offering_id_course_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "academic"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "academic"."reviews"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ADD CONSTRAINT "event_tickets_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "app"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."game_records" ADD CONSTRAINT "game_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."game_sessions" ADD CONSTRAINT "game_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points"."accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points"."daily_event_counts" ADD CONSTRAINT "daily_event_counts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "points"."ledger_entries" ADD CONSTRAINT "ledger_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private"."user_identities" ADD CONSTRAINT "user_identities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private"."user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_meetings_offering_idx" ON "academic"."course_meetings" USING btree ("offering_id");--> statement-breakpoint
CREATE INDEX "course_offering_professors_professor_idx" ON "academic"."course_offering_professors" USING btree ("professor_id");--> statement-breakpoint
CREATE INDEX "course_offerings_term_idx" ON "academic"."course_offerings" USING btree ("year","term");--> statement-breakpoint
CREATE INDEX "course_completions_user_idx" ON "academic"."course_completions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "reviews_created_idx" ON "academic"."reviews" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_user_offering_unique" ON "academic"."reviews" USING btree ("user_id","offering_id");--> statement-breakpoint
CREATE INDEX "timetable_items_offering_idx" ON "academic"."timetable_items" USING btree ("offering_id","timetable_id");--> statement-breakpoint
CREATE UNIQUE INDEX "timetables_one_confirmed_per_term_unique" ON "academic"."timetables" USING btree ("user_id","year","term") WHERE "academic"."timetables"."is_confirmed" = true;--> statement-breakpoint
CREATE INDEX "timetables_confirmed_term_idx" ON "academic"."timetables" USING btree ("year","term") WHERE "academic"."timetables"."is_confirmed" = true;--> statement-breakpoint
CREATE INDEX "meetup_responses_user_idx" ON "app"."meetup_responses" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "meetups_creator_idx" ON "app"."meetups" USING btree ("creator_id");--> statement-breakpoint
CREATE INDEX "push_subscriptions_endpoint_idx" ON "app"."push_subscriptions" USING btree ("endpoint");--> statement-breakpoint
CREATE INDEX "comments_post_created_idx" ON "community"."comments" USING btree ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "posts_board_created_idx" ON "community"."posts" USING btree ("board_id","created_at");--> statement-breakpoint
CREATE INDEX "submissions_kind_created_idx" ON "community"."submissions" USING btree ("kind","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "event_plays_active_win_unique" ON "app"."event_plays" USING btree ("event_id","user_id") WHERE "app"."event_plays"."outcome" = 'win' and "app"."event_plays"."cancelled_at" is null;--> statement-breakpoint
CREATE INDEX "event_plays_event_outcome_idx" ON "app"."event_plays" USING btree ("event_id","outcome");--> statement-breakpoint
CREATE INDEX "event_tickets_event_user_created_idx" ON "app"."event_tickets" USING btree ("event_id","user_id","created_at");--> statement-breakpoint
CREATE INDEX "game_records_game_week_score_idx" ON "app"."game_records" USING btree ("game","week","score");--> statement-breakpoint
CREATE INDEX "point_ledger_entries_user_created_idx" ON "points"."ledger_entries" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "point_ledger_entries_event_type_idx" ON "points"."ledger_entries" USING btree ("event_type");--> statement-breakpoint
CREATE INDEX "user_identities_user_id_idx" ON "private"."user_identities" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_profiles_email_idx" ON "private"."user_profiles" USING btree ("email");--> statement-breakpoint
-- drizzle-kit이 만들지 않는 내용: 테이블 접근 제한(RLS)과 기본 데이터
ALTER TABLE "academic"."course_meetings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."course_offering_professors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."course_offerings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."course_completions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."courses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."graduation_policies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."professors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."student_academic_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."timetable_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "academic"."timetables" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."activity_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."banners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."file_metas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."meetup_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."meetups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."push_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."throttles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."comments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."post_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."post_likes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."posts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."submission_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."submission_supports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community"."submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."event_blocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."event_plays" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."event_tickets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."game_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."game_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "points"."accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "points"."daily_event_counts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "points"."ledger_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "private"."user_identities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "private"."user_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
INSERT INTO "academic"."graduation_policies" (
	"name", "admission_year_from", "admission_year_to", "rules"
) VALUES
(
	'2022–2024학번', 2022, 2024,
	'{"totalCredits":128,"categoryRequirements":{"VC":8,"EF":28,"EL":40,"MN":16,"HASS":4,"ESP":4,"IR":4,"CAPS":4,"EN":4,"RC":4,"FR":12},"subcategoryRequirements":[{"category":"EF","subcategory":"math","minimumCredits":4},{"category":"EF","subcategory":"physics","minimumCredits":4},{"category":"EF","subcategory":"chemistry","minimumCredits":4},{"category":"EF","subcategory":"data_literacy","minimumCredits":4}],"levelRequirements":[{"category":"EL","minimumLevel":4,"minimumCredits":8}],"courseCountAwards":[{"category":"ESP","minimumLevel":3,"minimumCourses":2,"awardedCredits":4,"requiresCompletedSequence":true}],"subcategoryCaps":[{"category":"EF","subcategory":"ap","maximumCredits":4}],"courseSequences":[{"category":"ESP","stages":[["ES1001"],["ES1002"],["ES2001","ES2002"],["ES3001","ES3002"]],"waivedStagesByStartLevel":{"1":0,"2":1,"3":2}}]}'::jsonb
),
(
	'2025학번 이후', 2025, 2100,
	'{"totalCredits":128,"categoryRequirements":{"VC":8,"EF":28,"EL":40,"MN":16,"HASS":4,"ESP":4,"IR":4,"CAPS":4,"EN":4,"RC":4,"FR":12},"subcategoryRequirements":[{"category":"EF","subcategory":"math","minimumCredits":8},{"category":"EF","subcategory":"physics","minimumCredits":4},{"category":"EF","subcategory":"chemistry","minimumCredits":4},{"category":"EF","subcategory":"data_literacy","minimumCredits":4}],"levelRequirements":[{"category":"EL","minimumLevel":4,"minimumCredits":8}],"courseCountAwards":[{"category":"ESP","minimumLevel":3,"minimumCourses":2,"awardedCredits":4,"requiresCompletedSequence":true}],"subcategoryCaps":[{"category":"EF","subcategory":"ap","maximumCredits":4}],"courseSequences":[{"category":"ESP","stages":[["ES1001"],["ES1002"],["ES2001","ES2002"],["ES3001","ES3002"]],"waivedStagesByStartLevel":{"1":0,"2":1,"3":2}}]}'::jsonb
);
--> statement-breakpoint
INSERT INTO "app"."events" ("slug", "starts_at", "ends_at", "prize_limit")
VALUES ('2026-fall-review', '2026-12-01T00:00:00+09:00', '2026-12-08T18:00:00+09:00', 20);--> statement-breakpoint
CREATE TABLE "community"."club_officers" (
	"role" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "club_officers_role_check" CHECK ("community"."club_officers"."role" = 'president'),
	CONSTRAINT "club_officers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action
);
--> statement-breakpoint
ALTER TABLE "community"."club_officers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."clubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'etc' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"leader_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clubs_name_unique" UNIQUE("name"),
	CONSTRAINT "clubs_category_check" CHECK ("community"."clubs"."category" in ('academic', 'sports', 'music', 'hobby', 'service', 'etc')),
	CONSTRAINT "clubs_leader_id_users_id_fk" FOREIGN KEY ("leader_id") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action
);
--> statement-breakpoint
ALTER TABLE "community"."clubs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "community"."club_files" (
	"club_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	CONSTRAINT "club_files_club_id_file_id_pk" PRIMARY KEY("club_id","file_id"),
	CONSTRAINT "club_files_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "community"."clubs"("id") ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "club_files_file_id_file_metas_id_fk" FOREIGN KEY ("file_id") REFERENCES "app"."file_metas"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
ALTER TABLE "community"."club_files" ENABLE ROW LEVEL SECURITY;
