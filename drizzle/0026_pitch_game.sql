ALTER TABLE "app"."game_records" DROP CONSTRAINT "game_records_game_check";
--> statement-breakpoint
ALTER TABLE "app"."game_records" ADD CONSTRAINT "game_records_game_check" CHECK ("app"."game_records"."game" in ('reaction', 'color', 'recycling', 'pitch'));
--> statement-breakpoint
ALTER TABLE "app"."game_records" DROP CONSTRAINT "game_records_score_check";
--> statement-breakpoint
ALTER TABLE "app"."game_records" ADD CONSTRAINT "game_records_score_check" CHECK (("app"."game_records"."game" = 'reaction' and "app"."game_records"."score" between 0 and 2000) or ("app"."game_records"."game" in ('color', 'recycling', 'pitch') and "app"."game_records"."score" between 1 and 200));
--> statement-breakpoint
ALTER TABLE "app"."game_sessions" DROP CONSTRAINT "game_sessions_game_check";
--> statement-breakpoint
ALTER TABLE "app"."game_sessions" ADD CONSTRAINT "game_sessions_game_check" CHECK ("app"."game_sessions"."game" in ('reaction', 'color', 'recycling', 'pitch'));
