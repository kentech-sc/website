UPDATE "app"."users" SET "group" = 'user' WHERE "group" = 'auditor';
--> statement-breakpoint
ALTER TABLE "app"."users" DROP CONSTRAINT "users_group_check";
--> statement-breakpoint
ALTER TABLE "app"."users" ADD CONSTRAINT "users_group_check" CHECK ("app"."users"."group" in ('guest', 'user', 'moderator', 'manager', 'dev'));
--> statement-breakpoint
DROP TABLE IF EXISTS "community"."audit_reports";
