CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text,
	`period` text DEFAULT 'month' NOT NULL,
	`limit_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "budgets_limit_positive" CHECK("budgets"."limit_minor" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `budgets_category_unique` ON `budgets` (`category_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `budgets_overall_unique` ON `budgets` (`period`) WHERE "budgets"."category_id" IS NULL;