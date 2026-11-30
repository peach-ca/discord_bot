CREATE TABLE `availabilities` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	CONSTRAINT "availabilities_range_check" CHECK("availabilities"."start_at" < "availabilities"."end_at")
);
--> statement-breakpoint
CREATE INDEX `availabilities_guild_user_idx` ON `availabilities` (`guild_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `boards` (
	`guild_id` text PRIMARY KEY NOT NULL,
	`channel_id` text NOT NULL,
	`message_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guild_id` text NOT NULL,
	`title` text NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`creator_id` text NOT NULL,
	`notified_at` integer,
	CONSTRAINT "events_range_check" CHECK("events"."start_at" < "events"."end_at")
);
--> statement-breakpoint
CREATE INDEX `events_start_idx` ON `events` (`start_at`);--> statement-breakpoint
CREATE TABLE `participants` (
	`event_id` integer NOT NULL,
	`user_id` text NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade
);
