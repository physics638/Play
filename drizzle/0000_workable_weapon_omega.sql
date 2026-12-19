CREATE TABLE `game_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`creator` text NOT NULL,
	`revision` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`state` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_rooms_creator_unique` ON `game_rooms` (`creator`);--> statement-breakpoint
CREATE INDEX `rooms_expiry` ON `game_rooms` (`expires_at`);