DROP INDEX `expenses_local_date_idx`;--> statement-breakpoint
DROP INDEX `expenses_deleted_at_idx`;--> statement-breakpoint
CREATE INDEX `expenses_active_date_idx` ON `expenses` (`local_date`,`occurred_at`,`id`) WHERE "expenses"."deleted_at" IS NULL;