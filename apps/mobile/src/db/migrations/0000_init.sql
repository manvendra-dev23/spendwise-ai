CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`emoji` text NOT NULL,
	`color` text NOT NULL,
	`is_default` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`category_id` text NOT NULL,
	`merchant` text,
	`note` text,
	`payment_method` text,
	`occurred_at` text NOT NULL,
	`local_date` text NOT NULL,
	`tz` text NOT NULL,
	`source` text NOT NULL,
	`raw_transcript` text,
	`parse_status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_amount_positive" CHECK("expenses"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE INDEX `expenses_local_date_idx` ON `expenses` (`local_date`);--> statement-breakpoint
CREATE INDEX `expenses_category_date_idx` ON `expenses` (`category_id`,`local_date`);--> statement-breakpoint
CREATE INDEX `expenses_deleted_at_idx` ON `expenses` (`deleted_at`);